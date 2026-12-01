import fs from 'fs';
import path from 'path';
import {
  getArtifactRoot,
  getArtifactDirectories,
  getTestCaseName,
  sanitizeTestName,
} from './artifactPaths.js';

const artifactMap = new Map();

function isTracingManagedByPlaywright(testInfo) {
  const trace = testInfo.project.use.trace ?? testInfo.config.use.trace;
  return trace !== undefined && trace !== 'off';
}

function serializeError(error) {
  return {
    name: error.name || 'Error',
    message: error.message || String(error),
    stack: error.stack || null,
    location: error.location || null,
  };
}

export function getArtifactsForTest(testInfo) {
  return artifactMap.get(testInfo.testId);
}

export async function setupArtifactsForTest(page, context, testInfo) {
  const testName = getTestCaseName(
    testInfo.titlePath,
    testInfo.project.name
  );
  const rootDir = getArtifactRoot(testInfo.config);
  const {
    logsDir,
    screenshotDir,
    videoDir,
  } = getArtifactDirectories(rootDir, testName);
  const outputDir = testInfo.outputDir;
  const logPath = path.join(logsDir, 'test.log');
  const resultPath = path.join(logsDir, 'result.json');
  const tracePath = path.join(outputDir, 'trace.zip');

  const legacyTestName = `${sanitizeTestName(testInfo.project.name)}-${testName}`;
  for (const categoryDir of [
    path.dirname(logsDir),
    path.dirname(screenshotDir),
    path.dirname(videoDir),
  ]) {
    for (const folderName of [testName, legacyTestName]) {
      fs.rmSync(path.join(categoryDir, folderName), {
        recursive: true,
        force: true,
      });
    }
  }
  for (const directory of [logsDir, screenshotDir, videoDir]) {
    fs.mkdirSync(directory, { recursive: true });
  }

  const artifacts = {
    testName,
    rootDir,
    outputDir,
    logPath,
    resultPath,
    screenshotDir,
    videoDir,
    tracePath,
    artifactErrors: [],
    traceStarted: false,
    writeLog(message) {
      const timestamp = new Date().toISOString();
      fs.appendFileSync(logPath, `[${timestamp}] ${message}\n`);
    },
    async captureScreenshot(label = 'step') {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const safeLabel = sanitizeTestName(label) || 'step';
      const filePath = path.join(
        screenshotDir,
        `${timestamp}_${safeLabel}.png`
      );
      await page.screenshot({ path: filePath, fullPage: false });
      this.writeLog(`Screenshot saved: ${path.relative(rootDir, filePath)}`);
      return filePath;
    },
  };

  artifacts.captureStep = artifacts.captureScreenshot;
  artifactMap.set(testInfo.testId, artifacts);
  artifacts.writeLog(`Starting test: ${testInfo.title}`);

  page.on('console', (msg) => {
    artifacts.writeLog(`console:${msg.type()}: ${msg.text()}`);
  });

  page.on('pageerror', (error) => {
    artifacts.writeLog(`pageerror: ${error.message}`);
  });

  page.on('requestfailed', (request) => {
    artifacts.writeLog(
      `requestfailed: ${request.url()} :: ${request.failure()?.errorText || 'Unknown error'}`
    );
  });

  if (!isTracingManagedByPlaywright(testInfo)) {
    await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
    artifacts.traceStarted = true;
  }

  return artifacts;
}

export async function finalizeArtifactsForTest(page, context, testInfo) {
  const artifacts = getArtifactsForTest(testInfo);
  if (!artifacts) {
    return;
  }

  if (page.isClosed()) {
    artifacts.writeLog('Final screenshot skipped because the page was closed.');
  } else {
    try {
      await artifacts.captureScreenshot('final');
    } catch (error) {
      const message = `Final screenshot error: ${error.message}`;
      artifacts.artifactErrors.push(message);
      artifacts.writeLog(message);
    }
  }

  if (artifacts.traceStarted) {
    try {
      await context.tracing.stop({ path: artifacts.tracePath });
      artifacts.writeLog(`Trace saved: ${path.relative(artifacts.rootDir, artifacts.tracePath)}`);
    } catch (error) {
      const message = `Trace save error: ${error.message}`;
      artifacts.artifactErrors.push(message);
      artifacts.writeLog(message);
    }
  }

  artifacts.writeLog(`Completed test with status: ${testInfo.status}`);

  const videoSetting = testInfo.project.use.video ?? testInfo.config.use.video;
  const result = {
    testId: testInfo.testId,
    title: testInfo.title,
    titlePath: testInfo.titlePath,
    file: testInfo.file,
    line: testInfo.line,
    column: testInfo.column,
    project: testInfo.project.name,
    status: testInfo.status,
    expectedStatus: testInfo.expectedStatus,
    durationMs: testInfo.duration,
    retry: testInfo.retry,
    errors: testInfo.errors.map(serializeError),
    artifactErrors: artifacts.artifactErrors,
    artifacts: {
      log: path.relative(artifacts.rootDir, artifacts.logPath),
      screenshots: fs.readdirSync(artifacts.screenshotDir),
      trace: fs.existsSync(artifacts.tracePath)
        ? path.relative(artifacts.rootDir, artifacts.tracePath)
        : null,
      video: videoSetting && videoSetting !== 'off'
        ? path.relative(
          artifacts.rootDir,
          path.join(artifacts.videoDir, 'video.webm')
        )
        : null,
    },
  };

  fs.writeFileSync(artifacts.resultPath, `${JSON.stringify(result, null, 2)}\n`);
  artifactMap.delete(testInfo.testId);
}

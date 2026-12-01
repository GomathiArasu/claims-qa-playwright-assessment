import fs from 'fs';
import path from 'path';
import {
  getArtifactDirectories,
  getArtifactRoot,
  getTestCaseName,
} from './artifactPaths.js';

function writeAttachment(attachment, destination) {
  if (attachment.path) {
    fs.copyFileSync(attachment.path, destination);
    return true;
  }
  if (attachment.body) {
    fs.writeFileSync(destination, attachment.body);
    return true;
  }
  return false;
}

function uniqueScreenshotPath(screenshotDir, attachment, index) {
  const label = String(attachment.name || `screenshot-${index + 1}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `screenshot-${index + 1}`;
  const extension = path.extname(attachment.path || '') || '.png';
  return path.join(screenshotDir, `${label}-${index + 1}${extension}`);
}

export default class ArtifactReporter {
  onBegin(config) {
    this.rootDir = getArtifactRoot(config);
    this.projectNames = config.projects.map((project) => project.name);
  }

  onTestEnd(test, result) {
    const titlePath = test.titlePath();
    const projectName = this.projectNames.includes(titlePath[0])
      ? titlePath[0]
      : this.projectNames.includes(titlePath[1])
        ? titlePath[1]
        : undefined;
    const testCaseName = getTestCaseName(titlePath, projectName);
    const directories = getArtifactDirectories(this.rootDir, testCaseName);
    fs.mkdirSync(directories.logsDir, { recursive: true });
    fs.mkdirSync(directories.screenshotDir, { recursive: true });
    fs.mkdirSync(directories.videoDir, { recursive: true });

    const screenshotAttachments = result.attachments.filter(
      (attachment) => attachment.contentType === 'image/png'
    );
    screenshotAttachments.forEach((attachment, index) => {
      const destination = uniqueScreenshotPath(
        directories.screenshotDir,
        attachment,
        index
      );
      if (writeAttachment(attachment, destination)) {
        fs.appendFileSync(
          path.join(directories.logsDir, 'test.log'),
          `Playwright screenshot saved: ${path.relative(this.rootDir, destination)}\n`
        );
      }
    });

    const videoAttachment = result.attachments.find(
      (attachment) => attachment.contentType === 'video/webm'
        || attachment.name === 'video'
    );
    const videoPath = path.join(directories.videoDir, 'video.webm');
    const hasVideo = videoAttachment
      ? writeAttachment(videoAttachment, videoPath)
      : false;

    if (hasVideo) {
      fs.appendFileSync(
        path.join(directories.logsDir, 'test.log'),
        `Video saved: ${path.relative(this.rootDir, videoPath)}\n`
      );
    }

    const resultPath = path.join(directories.logsDir, 'result.json');
    if (fs.existsSync(resultPath)) {
      const summary = JSON.parse(fs.readFileSync(resultPath, 'utf8'));
      summary.artifacts.screenshots = fs.readdirSync(directories.screenshotDir);
      summary.artifacts.video = hasVideo
        ? path.relative(this.rootDir, videoPath)
        : null;
      fs.writeFileSync(resultPath, `${JSON.stringify(summary, null, 2)}\n`);
    }
  }
}

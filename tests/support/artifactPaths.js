import path from 'path';

export function sanitizeTestName(value) {
  return String(value || 'unnamed-test')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'unnamed-test';
}

export function getArtifactRoot(config) {
  const configDir = config.configFile
    ? path.dirname(path.resolve(config.configFile))
    : config.rootDir;
  return path.join(configDir, 'test-results');
}

export function getTestCaseName(titlePath, projectName) {
  const withoutReporterRoot = titlePath[0] === ''
    ? titlePath.slice(1)
    : titlePath;
  const casePath = withoutReporterRoot[0] === projectName
    ? withoutReporterRoot.slice(1)
    : withoutReporterRoot;
  return sanitizeTestName(casePath.join(' - '));
}

export function getArtifactDirectories(outputDir, testCaseName) {
  return {
    logsDir: path.join(outputDir, 'Logs', testCaseName),
    screenshotDir: path.join(outputDir, 'Screenshots', testCaseName),
    videoDir: path.join(outputDir, 'Videos', testCaseName),
  };
}

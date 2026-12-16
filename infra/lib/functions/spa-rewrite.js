// CloudFront Function (runtime cloudfront-js-2.0), viewer-request on the web behavior only.
// Rewrites SPA routes (no file extension) to /index.html; assets and "/" pass through.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- entrypoint called by CloudFront
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri !== '/' && uri.indexOf('.') === -1) {
    request.uri = '/index.html';
  }
  return request;
}

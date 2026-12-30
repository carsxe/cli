/** Record the request separately from the CLI's stdout. No network. */
global.fetch = async (url, { method = "GET", headers, body } = {}) => {
  const request = { method, url, headers, body: body && JSON.parse(body) };
  process.stderr.write(`FETCH ${JSON.stringify(request)}\n`);
  if (new URL(url).pathname === "/v1/recalls-batch/download") {
    return new Response("vin,recalls\n1HGCM82633A004352,2");
  }
  return Response.json({ success: true });
};

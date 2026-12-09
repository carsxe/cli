/** Test double: record the CarsXE URL and return a successful JSON body. No network. */
global.fetch = async (url) => {
  process.stderr.write(`FETCH ${url}\n`);
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    json: async () => ({ success: true }),
  };
};

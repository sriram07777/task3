const http = require("http");
const handler = require("./api/index");

const PORT = Number(process.env.PORT) || 5000;

const server = http.createServer((req, res) => {
  handler(req, res);
});

server.listen(PORT, () => {
  console.log(`InternHub Backend running at http://localhost:${PORT}`);
});

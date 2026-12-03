// A stand-in for ViaCEP and BrasilAPI, so the end-to-end suite never calls the real services.
// The web server is started with CEP_VIACEP_URL=<this>/ws and CEP_BRASILAPI_URL=<this>/brasilapi.
//
//   01001000  found by ViaCEP (Praça da Sé, São Paulo)
//   99999999  unknown to both: "not found"
//   22222222  unknown to ViaCEP, known to BrasilAPI: the fallback
//   55555555  both services fail: "unavailable"
import { createServer } from "node:http";

const port = Number(process.env.E2E_CEP_PORT ?? 3199);

const SE = {
  cep: "01001-000",
  logradouro: "Praça da Sé",
  bairro: "Sé",
  localidade: "São Paulo",
  uf: "SP",
};

function send(response, status, body) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const via = /^\/ws\/(\d{8})\/json\/?$/.exec(pathname);
  const brasil = /^\/brasilapi\/(\d{8})$/.exec(pathname);
  if (via) {
    if (via[1] === "01001000") return send(response, 200, SE);
    if (via[1] === "55555555") return send(response, 503, { message: "down" });
    return send(response, 200, { erro: true });
  }
  if (brasil) {
    if (brasil[1] === "22222222") {
      return send(response, 200, {
        cep: "22222222",
        state: "RJ",
        city: "Rio de Janeiro",
        neighborhood: "Centro",
        street: "Rua da Assembleia",
      });
    }
    if (brasil[1] === "55555555") return send(response, 503, { message: "down" });
    return send(response, 404, { message: "CEP não encontrado" });
  }
  if (pathname === "/health") return send(response, 200, { ok: true });
  return send(response, 404, { message: "not found" });
}).listen(port, "127.0.0.1");

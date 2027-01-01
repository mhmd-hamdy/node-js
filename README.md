# Products API

A small Express JSON API. Five products live in memory, three data endpoints plus a health
check, validation on everything that comes in, and JSON error bodies instead of HTML stack
traces.

![The API's root page](docs/screenshot.png)

## Endpoints

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/api/products` | List products. Optional `?category=` and `?limit=` |
| `GET` | `/api/products/:id` | One product, or a JSON 404 |
| `POST` | `/api/products` | Create a product, with validation |
| `GET` | `/api/health` | `{"status":"ok","uptimeSeconds":n}` |

`category` must be one of `peripherals`, `desks`, `audio`. `limit` must be a whole number
from 1 to 100. Anything else is a `400` with `{"error":"invalid_query"}`.

A create body needs `name` (string, 1 to 80 characters), `category` (one of the three above),
`price` (number greater than 0, rounded to cents) and `stock` (whole number, 0 or more). The
response is `201` with the created product, including the id the API assigned.

## Run it

```bash
npm install
npm start          # http://localhost:3000
npm run dev        # same, restarts on file change
npm test           # node:test against a real server on an ephemeral port
```

`PORT` overrides the port. The server reads it as `Number(process.env.PORT) || 3000`, which is
what most hosts set for you.

## curl examples

```bash
curl http://localhost:3000/api/products
```

```json
{"count":5,"products":[{"id":1,"name":"Wireless Keyboard","category":"peripherals","price":49.99,"stock":12}]}
```

```bash
curl "http://localhost:3000/api/products?category=audio&limit=2"
curl http://localhost:3000/api/products/2
curl http://localhost:3000/api/health
```

One product that is not there:

```bash
curl -i http://localhost:3000/api/products/99
# HTTP/1.1 404 Not Found
# {"error":"not_found","message":"No product with id 99"}
```

Create one:

```bash
curl -X POST http://localhost:3000/api/products \
  -H 'content-type: application/json' \
  -d '{"name":"Studio Microphone","category":"audio","price":129.5,"stock":3}'
# HTTP/1.1 201 Created
# {"product":{"id":6,"name":"Studio Microphone","category":"audio","price":129.5,"stock":3}}
```

Send a bad body and you get every problem at once, keyed by field:

```bash
curl -X POST http://localhost:3000/api/products \
  -H 'content-type: application/json' \
  -d '{"name":"","category":"toys","price":-5,"stock":1.5}'
# HTTP/1.1 400 Bad Request
# {"error":"validation_failed","details":[
#   {"field":"name","message":"name is required and must be a string"},
#   {"field":"category","message":"category must be one of: peripherals, desks, audio"},
#   {"field":"price","message":"price must be a number greater than 0"},
#   {"field":"stock","message":"stock must be a whole number, 0 or more"}]}
```

Malformed JSON is caught before routing and answered as JSON too:

```bash
curl -X POST http://localhost:3000/api/products -H 'content-type: application/json' -d '{"name": '
# HTTP/1.1 400 Bad Request
# {"error":"invalid_json","message":"Request body is not valid JSON"}
```

## Deploy

The repo ships a `Dockerfile`, so any container host takes it as is: Render, Railway, Fly.io
or a plain VPS. Set the service's port to the `PORT` the host gives you, or leave the default
3000. Build and run it locally to check:

```bash
docker build -t products-api .
docker run -p 3000:3000 products-api
```

**Live link:** not deployed yet. It goes here once the first deploy runs.

## How it is put together

```
app.js          builds the app and exports it (no port binding)
server.js       reads PORT and listens
lib/validate.js the validation rules, as plain functions
data/products.json  the starting products, read into memory at boot
test/api.test.js    node:test, real HTTP against an ephemeral port
views/home.html     the page you get at /
```

`app.js` exports a `createApp(initialProducts)` function instead of starting a server on
import. That is what lets the tests run against a fresh copy of the data on a random port, in
parallel if they want to, without touching port 3000.

## What this API does not do

Products live in memory. Restart the server and the list is back to the five in
`data/products.json`, including anything you created. There is no database, no auth, and no
persistence layer, on purpose: it is a small API, not a store.

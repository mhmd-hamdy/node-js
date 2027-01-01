const test = require('node:test')
const assert = require('node:assert/strict')

const { createApp } = require('../app')

const SAMPLE = [
  { id: 1, name: 'Wireless Keyboard', category: 'peripherals', price: 49.99, stock: 12 },
  { id: 2, name: 'USB-C Hub', category: 'peripherals', price: 34.5, stock: 30 },
  { id: 3, name: 'Desk Lamp', category: 'desks', price: 39.9, stock: 0 },
]

/** Start the app on an ephemeral port and return its base URL and a stop function. */
async function startServer() {
  const app = createApp(SAMPLE)
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const { port } = server.address()
  return {
    base: `http://127.0.0.1:${port}`,
    stop: () => new Promise((resolve) => server.close(resolve)),
  }
}

test('GET /api/products returns the list and honours filters', async (t) => {
  const { base, stop } = await startServer()
  t.after(stop)

  const all = await fetch(`${base}/api/products`)
  assert.equal(all.status, 200)
  const body = await all.json()
  assert.equal(body.count, 3)
  assert.equal(body.products.length, 3)

  const filtered = await fetch(`${base}/api/products?category=peripherals&limit=1`)
  assert.equal(filtered.status, 200)
  const filteredBody = await filtered.json()
  assert.equal(filteredBody.count, 1)
  assert.equal(filteredBody.products[0].name, 'Wireless Keyboard')

  const badFilter = await fetch(`${base}/api/products?category=toys`)
  assert.equal(badFilter.status, 400)
  assert.equal((await badFilter.json()).error, 'invalid_query')
})

test('GET /api/products/:id returns one product, or a JSON 404', async (t) => {
  const { base, stop } = await startServer()
  t.after(stop)

  const found = await fetch(`${base}/api/products/2`)
  assert.equal(found.status, 200)
  assert.equal((await found.json()).product.name, 'USB-C Hub')

  const missing = await fetch(`${base}/api/products/99`)
  assert.equal(missing.status, 404)
  const missingBody = await missing.json()
  assert.equal(missingBody.error, 'not_found')

  const badId = await fetch(`${base}/api/products/abc`)
  assert.equal(badId.status, 400)
  assert.equal((await badId.json()).error, 'invalid_id')
})

test('POST /api/products creates a product and assigns the next id', async (t) => {
  const { base, stop } = await startServer()
  t.after(stop)

  const response = await fetch(`${base}/api/products`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Studio Microphone', category: 'audio', price: 129.5, stock: 3 }),
  })
  assert.equal(response.status, 201)
  const { product } = await response.json()
  assert.equal(product.id, 4)
  assert.equal(product.name, 'Studio Microphone')

  const list = await (await fetch(`${base}/api/products`)).json()
  assert.equal(list.count, 4)
})

test('POST /api/products rejects a bad body with per-field errors', async (t) => {
  const { base, stop } = await startServer()
  t.after(stop)

  const response = await fetch(`${base}/api/products`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: '', category: 'toys', price: -5, stock: 1.5 }),
  })
  assert.equal(response.status, 400)
  const body = await response.json()
  assert.equal(body.error, 'validation_failed')
  const fields = body.details.map((detail) => detail.field).sort()
  assert.deepEqual(fields, ['category', 'name', 'price', 'stock'])
})

test('malformed JSON and unknown routes answer with JSON, not HTML', async (t) => {
  const { base, stop } = await startServer()
  t.after(stop)

  const badJson = await fetch(`${base}/api/products`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"name": ',
  })
  assert.equal(badJson.status, 400)
  assert.equal((await badJson.json()).error, 'invalid_json')

  const unknown = await fetch(`${base}/nope`)
  assert.equal(unknown.status, 404)
  assert.equal((await unknown.json()).error, 'not_found')
})

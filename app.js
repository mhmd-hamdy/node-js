const express = require('express')

const { CATEGORIES, validateId, validateProduct } = require('./lib/validate')

/**
 * Build the app. Kept separate from server.js so tests can import it and listen
 * on an ephemeral port without starting a second process.
 */
function createApp(initialProducts = require('./data/products.json')) {
  const app = express()
  const products = initialProducts.map((product) => ({ ...product }))
  let nextId = products.reduce((max, product) => Math.max(max, product.id), 0) + 1

  app.use(express.json({ limit: '16kb' }))

  app.get('/', (req, res) => {
    res.sendFile('home.html', { root: `${__dirname}/views` })
  })

  // 1. List products, with optional ?category= and ?limit= filters.
  app.get('/api/products', (req, res) => {
    const { category, limit } = req.query

    if (category !== undefined && !CATEGORIES.includes(category)) {
      return res.status(400).json({
        error: 'invalid_query',
        message: `category must be one of: ${CATEGORIES.join(', ')}`,
      })
    }

    let result = category ? products.filter((p) => p.category === category) : products

    if (limit !== undefined) {
      const parsed = Number(limit)
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
        return res.status(400).json({
          error: 'invalid_query',
          message: 'limit must be a whole number between 1 and 100',
        })
      }
      result = result.slice(0, parsed)
    }

    res.json({ count: result.length, products: result })
  })

  // 2. Read one product.
  app.get('/api/products/:id', (req, res) => {
    const { id, error } = validateId(req.params.id)
    if (error) {
      return res.status(400).json({ error: 'invalid_id', message: error.message })
    }

    const product = products.find((p) => p.id === id)
    if (!product) {
      return res.status(404).json({ error: 'not_found', message: `No product with id ${id}` })
    }

    res.json({ product })
  })

  // 3. Create a product.
  app.post('/api/products', (req, res) => {
    const { value, errors } = validateProduct(req.body)
    if (errors.length) {
      return res.status(400).json({ error: 'validation_failed', details: errors })
    }

    const product = { id: nextId++, ...value }
    products.push(product)
    res.status(201).json({ product })
  })

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) })
  })

  // Unknown path.
  app.use((req, res) => {
    res.status(404).json({ error: 'not_found', message: `No route for ${req.method} ${req.path}` })
  })

  // Anything thrown or passed to next(err) lands here as JSON, never an HTML
  // stack trace.
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'invalid_json', message: 'Request body is not valid JSON' })
    }
    console.error(err)
    res.status(500).json({ error: 'server_error', message: 'Something went wrong' })
  })

  return app
}

module.exports = { createApp }

// Small hand-rolled validator. No schema library, so the rules are readable
// and the API has no dependency beyond Express.

const CATEGORIES = ['peripherals', 'desks', 'audio']

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Validate a create-product payload.
 * Returns { value, errors }: value is the cleaned object, errors is a list of
 * { field, message } so the client can show them next to the right input.
 */
function validateProduct(body) {
  const errors = []
  const value = {}

  if (!isPlainObject(body)) {
    return { value: null, errors: [{ field: 'body', message: 'Expected a JSON object' }] }
  }

  if (typeof body.name !== 'string' || body.name.trim() === '') {
    errors.push({ field: 'name', message: 'name is required and must be a string' })
  } else if (body.name.trim().length > 80) {
    errors.push({ field: 'name', message: 'name must be 80 characters or fewer' })
  } else {
    value.name = body.name.trim()
  }

  if (!CATEGORIES.includes(body.category)) {
    errors.push({ field: 'category', message: `category must be one of: ${CATEGORIES.join(', ')}` })
  } else {
    value.category = body.category
  }

  if (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price <= 0) {
    errors.push({ field: 'price', message: 'price must be a number greater than 0' })
  } else {
    value.price = Math.round(body.price * 100) / 100
  }

  if (!Number.isInteger(body.stock) || body.stock < 0) {
    errors.push({ field: 'stock', message: 'stock must be a whole number, 0 or more' })
  } else {
    value.stock = body.stock
  }

  return { value: errors.length ? null : value, errors }
}

/** Validate the :id route param. */
function validateId(raw) {
  const id = Number(raw)
  if (!Number.isInteger(id) || id <= 0) {
    return { id: null, error: { field: 'id', message: 'id must be a positive whole number' } }
  }
  return { id, error: null }
}

module.exports = { CATEGORIES, validateProduct, validateId }

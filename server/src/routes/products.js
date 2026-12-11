import { Router } from 'express';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { AppError, asyncHandler } from '../errors.js';
import { requireAuth } from '../middleware/auth.js';
import { validateProductInput, validateServiceInput } from '../validateProduct.js';
import { removeUpload } from '../uploads.js';

const router = Router();

// Every route below is scoped to the signed-in user.
router.use(requireAuth);

function assertObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'Invalid product id.');
  }
  return id;
}

// GET /api/products — newest first, only this user's products.
router.get('/', asyncHandler(async (req, res) => {
  const products = await Product.find({ owner: req.user._id }).sort({ createdAt: -1 });
  res.json(products);
}));

// GET /api/products/:id
router.get('/:id', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id);
  const product = await Product.findOne({ _id: req.params.id, owner: req.user._id });
  if (!product) throw new AppError(404, 'Product not found.');
  res.json(product);
}));

// POST /api/products
router.post('/', asyncHandler(async (req, res) => {
  const { data, errors, valid } = validateProductInput(req.body);
  if (!valid) throw new AppError(422, 'Please check the product details.', errors);

  // Ownership and sample status are controlled by the server, never the client.
  delete data.isSample;

  const product = await Product.create({
    ...data,
    owner: req.user._id,
    isSample: false,
  });
  res.status(201).json(product);
}));

// PUT /api/products/:id
router.put('/:id', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id);

  const { data, errors, valid } = validateProductInput(req.body, { partial: true });
  if (!valid) throw new AppError(422, 'Please check the product details.', errors);

  delete data.isSample;

  const product = await Product.findOne({ _id: req.params.id, owner: req.user._id });
  if (!product) throw new AppError(404, 'Product not found.');

  const previousBill = product.bill;
  Object.assign(product, data);
  await product.save();

  if (previousBill && previousBill !== product.bill) {
    await removeUpload(previousBill);
  }

  res.json(product);
}));

// DELETE /api/products/samples — remove only this user's demo products.
// Must stay above "/:id" so "samples" is not parsed as an id.
router.delete('/samples', asyncHandler(async (req, res) => {
  const samples = await Product.find({ owner: req.user._id, isSample: true }).select('bill');
  const result = await Product.deleteMany({ owner: req.user._id, isSample: true });
  await Promise.all(samples.map((product) => removeUpload(product.bill)));
  res.json({ deleted: result.deletedCount });
}));

// DELETE /api/products — clear this user's vault.
router.delete('/', asyncHandler(async (req, res) => {
  const products = await Product.find({ owner: req.user._id }).select('bill');
  const result = await Product.deleteMany({ owner: req.user._id });
  await Promise.all(products.map((product) => removeUpload(product.bill)));
  res.json({ deleted: result.deletedCount });
}));

// DELETE /api/products/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id);
  const product = await Product.findOneAndDelete({
    _id: req.params.id,
    owner: req.user._id,
  });
  if (!product) throw new AppError(404, 'Product not found.');
  await removeUpload(product.bill);
  res.json({ deleted: 1, id: product.id });
}));

// --- Service history ---

// POST /api/products/:id/service-history
router.post('/:id/service-history', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id);
  const product = await Product.findOne({ _id: req.params.id, owner: req.user._id });
  if (!product) throw new AppError(404, 'Product not found.');

  const { data, errors, valid } = validateServiceInput(req.body);
  if (!valid) throw new AppError(422, 'Please check the service details.', errors);

  product.serviceHistory.push(data);
  await product.save();
  res.status(201).json(product);
}));

// PUT /api/products/:id/service-history/:recordId
router.put('/:id/service-history/:recordId', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id);
  assertObjectId(req.params.recordId);
  const product = await Product.findOne({ _id: req.params.id, owner: req.user._id });
  if (!product) throw new AppError(404, 'Product not found.');

  const record = product.serviceHistory.id(req.params.recordId);
  if (!record) throw new AppError(404, 'Service record not found.');

  const { data, errors, valid } = validateServiceInput(req.body, { partial: true });
  if (!valid) throw new AppError(422, 'Please check the service details.', errors);

  Object.assign(record, data);
  await product.save();
  res.json(product);
}));

// DELETE /api/products/:id/service-history/:recordId
router.delete('/:id/service-history/:recordId', asyncHandler(async (req, res) => {
  assertObjectId(req.params.id);
  assertObjectId(req.params.recordId);
  const product = await Product.findOne({ _id: req.params.id, owner: req.user._id });
  if (!product) throw new AppError(404, 'Product not found.');

  const record = product.serviceHistory.id(req.params.recordId);
  if (!record) throw new AppError(404, 'Service record not found.');

  record.deleteOne();
  await product.save();
  res.json(product);
}));

export default router;

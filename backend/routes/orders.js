const router = require('express').Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const auth = require('./_authMiddleware');

// create order (checkout)
router.post('/create', auth, async (req, res) => {
  try{
    const { items } = req.body; // [{ productId, qty }]
    if(!items || !Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'No items' });

    const orderItems = [];
    let total = 0;

    for(const it of items){
      const p = await Product.findById(it.productId);
      if(!p) return res.status(400).json({ error: 'Product not found' });
      if(p.stock < (it.qty || 1)) return res.status(400).json({ error: 'Out of stock' });
      const qty = Math.max(1, Number(it.qty) || 1);
      total += p.price * qty;
      orderItems.push({ product: p._id, price: p.price, qty });
    }

    // decrement stock
    for(const it of items){
      await Product.findByIdAndUpdate(it.productId, { $inc: { stock: -Math.max(1, Number(it.qty) || 1) } });
    }

    const order = new Order({ user: req.user.id, items: orderItems, total, status: 'completed' });
    await order.save();

    // optional: attach delivered accounts to response
    const delivered = [];
    for(const it of items){
      const p = await Product.findById(it.productId);
      delivered.push({ title: p.title, account: p.account, qty: it.qty });
    }

    res.json({ ok: true, orderId: order._id, total, delivered });
  }catch(err){ console.error(err); res.status(500).json({ error: 'server' }); }
});

// get user's orders
router.get('/', auth, async (req,res) => {
  try{
    const orders = await Order.find({ user: req.user.id }).populate('items.product');
    res.json(orders);
  }catch(err){ console.error(err); res.status(500).json({ error: 'server' }); }
});

module.exports = router;

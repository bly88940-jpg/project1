const router = require('express').Router();
const Product = require('../models/Product');
const auth = require('./_authMiddleware');

// GET products (with optional query ?q= & ?category= & ?sort=price-asc/desc)
router.get('/', async (req, res) => {
  try{
    const q = req.query.q ? { $text: { $search: req.query.q } } : {};
    const category = req.query.category;
    if(category) q.category = category;
    let items = await Product.find(q).lean();
    const sort = req.query.sort;
    if(sort === 'price-asc') items.sort((a,b)=>a.price-b.price);
    if(sort === 'price-desc') items.sort((a,b)=>b.price-a.price);
    res.json(items);
  }catch(err){ console.error(err); res.status(500).json({ error: 'server' }); }
});

// Admin add product
router.post('/', auth, async (req,res) => {
  try{
    if(req.user.role !== 'admin') return res.status(403).json({ error: 'Not allowed' });
    const { title, description, price, category, stock, account } = req.body;
    const p = new Product({ title, description, price, category, stock, account });
    await p.save();
    res.json(p);
  }catch(err){ console.error(err); res.status(500).json({ error: 'server' }); }
});

// Admin update
router.put('/:id', auth, async (req,res) => {
  try{
    if(req.user.role !== 'admin') return res.status(403).json({ error: 'Not allowed' });
    const p = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(p);
  }catch(err){ console.error(err); res.status(500).json({ error: 'server' }); }
});

// Admin delete
router.delete('/:id', auth, async (req,res) => {
  try{
    if(req.user.role !== 'admin') return res.status(403).json({ error: 'Not allowed' });
    await Product.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  }catch(err){ console.error(err); res.status(500).json({ error: 'server' }); }
});

module.exports = router;

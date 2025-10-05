const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  price: { type: Number, required: true, default: 0 },
  currency: { type: String, default: 'USD' },
  stock: { type: Number, default: 0 },
  category: { type: String, default: 'misc' },
  account: { type: String } // البيانات التي تُعرض للمشتري بعد الشراء
}, { timestamps: true });

module.exports = mongoose.model('Product', ProductSchema);

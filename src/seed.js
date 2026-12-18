import 'dotenv/config';
import mongoose from 'mongoose';
import { hashPassword } from 'better-auth/crypto';
import { connectDB } from './config/db.js';
import { Crop } from './modules/crop/crop.model.js';
import { Batch } from './modules/batch/batch.model.js';
import { Order } from './modules/order/order.model.js';
import { Payment } from './modules/payment/payment.model.js';

const { ObjectId } = mongoose.Types;

const now = new Date();
const daysFromNow = (days) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
const dateOnly = (days) => {
  const d = daysFromNow(days);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

const usersSeed = [
  {
    key: 'admin-1',
    name: 'Nadia Sultana',
    email: 'admin@krishihaat.com',
    password: 'Admin@123',
    image:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    role: 'admin',
    phone: '01711000001',
    district: 'Dhaka',
    address: 'House 14, Road 6, Dhanmondi, Dhaka',
    farmName: '',
    isVerified: true,
    createdAt: daysFromNow(-140),
  },
  {
    key: 'op-1',
    name: 'Abdur Rahman',
    email: 'operator@krishihaat.com',
    password: 'Operator@123',
    image:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    role: 'operator',
    phone: '01712000101',
    district: 'Rajshahi',
    address: 'Charghat Orchard Lane, Rajshahi',
    farmName: 'Padma Green Growers',
    isVerified: true,
    createdAt: daysFromNow(-135),
  },
  {
    key: 'op-2',
    name: 'Farida Begum',
    email: 'sundarban.coop@krishihaat.com',
    password: 'Demo@123',
    image:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    role: 'operator',
    phone: '01819000202',
    district: 'Satkhira',
    address: 'Shyamnagar Bazar Road, Satkhira',
    farmName: 'Sundarbans Harvest Co-op',
    isVerified: true,
    createdAt: daysFromNow(-132),
  },
  {
    key: 'op-3',
    name: 'Kamrul Islam',
    email: 'sylhet.valley@krishihaat.com',
    password: 'Demo@123',
    image:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    role: 'operator',
    phone: '01911000303',
    district: 'Sylhet',
    address: 'Jaintiapur Hill Track, Sylhet',
    farmName: 'Surma Valley Farmers',
    isVerified: false,
    createdAt: daysFromNow(-8),
  },
  {
    key: 'buyer-1',
    name: 'Tasnim Ahmed',
    email: 'user@krishihaat.com',
    password: 'User@123',
    image:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    role: 'user',
    phone: '01715112233',
    district: 'Dhaka',
    address: 'Flat 4B, Block C, Banani, Dhaka',
    farmName: '',
    isVerified: true,
    createdAt: daysFromNow(-97),
  },
  {
    key: 'buyer-2',
    name: 'Rafiqul Hasan',
    email: 'rafiq@example.com',
    password: 'Demo@123',
    image:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    role: 'user',
    phone: '01816223344',
    district: 'Chattogram',
    address: '22 Nasirabad Housing Society, Chattogram',
    farmName: '',
    isVerified: true,
    createdAt: daysFromNow(-89),
  },
  {
    key: 'buyer-3',
    name: 'Meherun Nesa',
    email: 'meher@example.com',
    password: 'Demo@123',
    image:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    role: 'user',
    phone: '01617334455',
    district: 'Sylhet',
    address: 'Zindabazar East, Sylhet',
    farmName: '',
    isVerified: true,
    createdAt: daysFromNow(-76),
  },
];

const cropsSeed = [
  {
    key: 'crop-1',
    name: 'Himsagar Mango',
    category: 'Fruit',
    image:
      'https://images.unsplash.com/photo-1553279768-865429fa0078?auto=format&fit=crop&w=800&q=80',
    season: 'Summer (May–Jun)',
    description:
      'Aromatic, fiberless Rajshahi orchard mangoes naturally ripened without carbide.',
    isActive: true,
    createdAt: daysFromNow(-130),
  },
  {
    key: 'crop-2',
    name: 'Madhupur Pineapple',
    category: 'Fruit',
    image:
      'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?auto=format&fit=crop&w=800&q=80',
    season: 'Winter & Monsoon',
    description:
      'Sweet, juicy Giant Kew pineapples grown on the red soil terraces of Madhupur.',
    isActive: true,
    createdAt: daysFromNow(-128),
  },
  {
    key: 'crop-3',
    name: 'Bogura Heirloom Tomato',
    category: 'Vegetable',
    image:
      'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80',
    season: 'Winter (Nov–Feb)',
    description:
      'Vine-ripened winter tomatoes harvested at peak sweetness from Bogura smallholder farms.',
    isActive: true,
    createdAt: daysFromNow(-125),
  },
  {
    key: 'crop-4',
    name: 'Munshiganj Diamond Potato',
    category: 'Vegetable',
    image:
      'https://images.unsplash.com/photo-1560493676-04071c5f467b?auto=format&fit=crop&w=800&q=80',
    season: 'Winter (Dec–Mar)',
    description:
      'Clean, thin-skinned table potatoes sorted fresh from alluvial fields in Munshiganj.',
    isActive: true,
    createdAt: daysFromNow(-122),
  },
  {
    key: 'crop-5',
    name: 'Dinajpur Kataribhog Rice',
    category: 'Rice & Grain',
    image:
      'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80',
    season: 'Aman (Nov–Jan)',
    description:
      'Traditional aromatic fine-grain rice from Dinajpur, milled in small batches after harvest.',
    isActive: true,
    createdAt: daysFromNow(-120),
  },
  {
    key: 'crop-6',
    name: 'Chandpur River Hilsa',
    category: 'Fish',
    image:
      'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&q=80',
    season: 'Post-Monsoon (Oct–Jan)',
    description:
      'Wild-caught Padma-Meghna confluence Hilsa packed immediately in insulated ice boxes.',
    isActive: true,
    createdAt: daysFromNow(-118),
  },
  {
    key: 'crop-7',
    name: 'Sundarbans Wildflower Honey',
    category: 'Honey & Dairy',
    image:
      'https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=800&q=80',
    season: 'Winter & Spring',
    description:
      'Raw, unfiltered mangrove blossom honey collected sustainably by licensed Satkhira mowals.',
    isActive: true,
    createdAt: daysFromNow(-115),
  },
  {
    key: 'crop-8',
    name: 'Khagrachhari Pahari Turmeric',
    category: 'Spice',
    image:
      'https://images.unsplash.com/photo-1666818398897-381dd5eb9139?auto=format&fit=crop&w=800&q=80',
    season: 'Winter (Dec–Feb)',
    description:
      'High-curcumin hill turmeric roots sun-cured and stone-cleaned in Khagrachhari.',
    isActive: true,
    createdAt: daysFromNow(-112),
  },
  {
    key: 'crop-9',
    name: 'Dinajpur China-3 Litchi',
    category: 'Fruit',
    image:
      'https://images.unsplash.com/photo-1543158189-e59fdbbd7c1d?auto=format&fit=crop&w=800&q=80',
    season: 'Summer (May–Jun)',
    description:
      'Small-seed, fragrant Dinajpur litchis currently off-season and deactivated by admin.',
    isActive: false,
    createdAt: daysFromNow(-108),
  },
];

async function seed() {
  await connectDB();

  const db = mongoose.connection.db;
  const userCol = db.collection('user');
  const accountCol = db.collection('account');

  const seededEmails = usersSeed.map((u) => u.email.toLowerCase());
  const existingUsers = await userCol.find({ email: { $in: seededEmails } }).toArray();
  const existingUserIds = existingUsers.map((u) => u._id);
  const existingUserIdStrings = existingUserIds.map((id) => id.toString());

  if (existingUserIds.length > 0) {
    await accountCol.deleteMany({
      $or: [
        { userId: { $in: existingUserIds } },
        { userId: { $in: existingUserIdStrings } },
      ],
    });
    await userCol.deleteMany({ email: { $in: seededEmails } });
  }

  await Promise.all([
    Crop.deleteMany({}),
    Batch.deleteMany({}),
    Order.deleteMany({}),
    Payment.deleteMany({}),
  ]);

  const userMap = new Map();
  const userDocs = [];
  const accountDocs = [];

  for (const u of usersSeed) {
    const _id = new ObjectId();
    const hashedPassword = await hashPassword(u.password);

    const userDoc = {
      _id,
      name: u.name,
      email: u.email.toLowerCase(),
      emailVerified: true,
      image: u.image,
      role: u.role,
      phone: u.phone,
      district: u.district,
      address: u.address,
      farmName: u.farmName,
      isVerified: u.isVerified,
      createdAt: u.createdAt,
      updatedAt: u.createdAt,
    };

    const accountDoc = {
      _id: new ObjectId(),
      userId: _id,
      accountId: _id.toString(),
      providerId: 'credential',
      password: hashedPassword,
      createdAt: u.createdAt,
      updatedAt: u.createdAt,
    };

    userDocs.push(userDoc);
    accountDocs.push(accountDoc);
    userMap.set(u.key, userDoc);
  }

  await userCol.insertMany(userDocs);
  await accountCol.insertMany(accountDocs);

  const cropMap = new Map();
  const cropDocs = cropsSeed.map((c) => {
    const _id = new ObjectId();
    const doc = {
      _id,
      name: c.name,
      category: c.category,
      image: c.image,
      season: c.season,
      description: c.description,
      isActive: c.isActive,
      createdAt: c.createdAt,
      updatedAt: c.createdAt,
    };
    cropMap.set(c.key, doc);
    return doc;
  });

  await Crop.insertMany(cropDocs);

  const op1 = userMap.get('op-1');
  const op2 = userMap.get('op-2');

  const batchesDef = [
    {
      key: 'batch-1',
      cropKey: 'crop-1',
      title: 'Early-Grafted Charghat Himsagar Harvest',
      description:
        'Hand-picked greenhouse-protected winter-bloom Himsagar mangoes sorted by size and packed in breathable bamboo crates.',
      image:
        'https://images.unsplash.com/photo-1553279768-865429fa0078?auto=format&fit=crop&w=800&q=80',
      district: 'Rajshahi',
      harvestDate: dateOnly(23),
      totalKg: 300,
      availableKg: 280,
      pricePerKg: 140,
      minOrderKg: 5,
      deliveryCharge: 120,
      status: 'open',
      op: op1,
      createdAt: daysFromNow(-8),
    },
    {
      key: 'batch-2',
      cropKey: 'crop-2',
      title: 'Madhupur Red-Soil Giant Kew Lot',
      description:
        'Sun-sweetened Giant Kew pineapples harvested at 80% golden color for natural transit ripening.',
      image:
        'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?auto=format&fit=crop&w=800&q=80',
      district: 'Tangail',
      harvestDate: dateOnly(17),
      totalKg: 250,
      availableKg: 250,
      pricePerKg: 95,
      minOrderKg: 5,
      deliveryCharge: 100,
      status: 'open',
      op: op1,
      createdAt: daysFromNow(-7),
    },
    {
      key: 'batch-3',
      cropKey: 'crop-3',
      title: 'Bogura Dew-Fresh Winter Tomatoes',
      description:
        'Firm, juicy heirloom tomatoes picked at dawn from organic-composted beds in Sherpur, Bogura.',
      image:
        'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=800&q=80',
      district: 'Bogura',
      harvestDate: dateOnly(10),
      totalKg: 400,
      availableKg: 400,
      pricePerKg: 65,
      minOrderKg: 5,
      deliveryCharge: 90,
      status: 'open',
      op: op1,
      createdAt: daysFromNow(-6),
    },
    {
      key: 'batch-4',
      cropKey: 'crop-4',
      title: 'First-Dig Munshiganj New Potatoes',
      description:
        'Freshly dug thin-skinned Diamond potatoes washed, air-dried, and packed in 10kg jute sacks.',
      image:
        'https://images.unsplash.com/photo-1560493676-04071c5f467b?auto=format&fit=crop&w=800&q=80',
      district: 'Munshiganj',
      harvestDate: dateOnly(28),
      totalKg: 600,
      availableKg: 550,
      pricePerKg: 48,
      minOrderKg: 10,
      deliveryCharge: 110,
      status: 'open',
      op: op2,
      createdAt: daysFromNow(-5),
    },
    {
      key: 'batch-5',
      cropKey: 'crop-5',
      title: 'New Aman Harvest Kataribhog Aromatic Rice',
      description:
        'Single-origin Dinajpur Kataribhog milled lightly to preserve natural aroma and cooking elongation.',
      image:
        'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=800&q=80',
      district: 'Dinajpur',
      harvestDate: dateOnly(33),
      totalKg: 500,
      availableKg: 420,
      pricePerKg: 115,
      minOrderKg: 10,
      deliveryCharge: 130,
      status: 'open',
      op: op1,
      createdAt: daysFromNow(-4),
    },
    {
      key: 'batch-6',
      cropKey: 'crop-6',
      title: 'Chandpur Boro-Mohona Fresh River Hilsa',
      description:
        '1kg+ graded silver Hilsa landed by morning boats at Chandpur and dispatched same-day in chilled gel packs.',
      image:
        'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&q=80',
      district: 'Chandpur',
      harvestDate: dateOnly(11),
      totalKg: 180,
      availableKg: 140,
      pricePerKg: 1250,
      minOrderKg: 2,
      deliveryCharge: 180,
      status: 'open',
      op: op2,
      createdAt: daysFromNow(-3),
    },
    {
      key: 'batch-7',
      cropKey: 'crop-7',
      title: 'Winter Khalisha Blossom Raw Honey',
      description:
        'Cold-strained raw honey sealed in food-grade glass jars directly at our Satkhira collection center.',
      image:
        'https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=800&q=80',
      district: 'Satkhira',
      harvestDate: dateOnly(21),
      totalKg: 150,
      availableKg: 125,
      pricePerKg: 850,
      minOrderKg: 1,
      deliveryCharge: 100,
      status: 'open',
      op: op2,
      createdAt: daysFromNow(-2),
    },
    {
      key: 'batch-8',
      cropKey: 'crop-8',
      title: 'Hill-Grown Whole Finger Turmeric',
      description:
        'Aromatic deep-orange Khagrachhari turmeric rhizomes sun-dried on bamboo mats with zero artificial color.',
      image:
        'https://images.unsplash.com/photo-1666818398897-381dd5eb9139?auto=format&fit=crop&w=800&q=80',
      district: 'Khagrachhari',
      harvestDate: dateOnly(46),
      totalKg: 200,
      availableKg: 175,
      pricePerKg: 320,
      minOrderKg: 2,
      deliveryCharge: 120,
      status: 'open',
      op: op2,
      createdAt: daysFromNow(-1),
    },
    {
      key: 'batch-9',
      cropKey: 'crop-7',
      title: 'Reserve Mangrove Comb Honey Batch',
      description:
        'Limited reserve extraction of pure mangrove comb honey; all pre-order slots now claimed.',
      image:
        'https://images.unsplash.com/photo-1613216512464-956a4ae40f8d?auto=format&fit=crop&w=800&q=80',
      district: 'Satkhira',
      harvestDate: dateOnly(12),
      totalKg: 100,
      availableKg: 0,
      pricePerKg: 900,
      minOrderKg: 2,
      deliveryCharge: 100,
      status: 'open',
      op: op2,
      createdAt: daysFromNow(-10),
    },
    {
      key: 'batch-10',
      cropKey: 'crop-3',
      title: 'Bogura Mid-December Salad Tomato Lot',
      description:
        'Harvested and dispatched via insulated vegetable van to Dhaka and Chattogram hubs.',
      image:
        'https://images.unsplash.com/photo-1546094096-0df4bcaaa337?auto=format&fit=crop&w=800&q=80',
      district: 'Bogura',
      harvestDate: dateOnly(-3),
      totalKg: 300,
      availableKg: 180,
      pricePerKg: 60,
      minOrderKg: 5,
      deliveryCharge: 90,
      status: 'dispatched',
      op: op1,
      createdAt: daysFromNow(-16),
    },
    {
      key: 'batch-11',
      cropKey: 'crop-6',
      title: 'Chandpur Morning Catch Hilsa Lot #11',
      description:
        'Fresh river Hilsa packed in crushed flake ice and currently en route to buyers.',
      image:
        'https://images.unsplash.com/photo-1510130387422-82bed34b37e9?auto=format&fit=crop&w=800&q=80',
      district: 'Chandpur',
      harvestDate: dateOnly(-4),
      totalKg: 120,
      availableKg: 70,
      pricePerKg: 1200,
      minOrderKg: 2,
      deliveryCharge: 180,
      status: 'dispatched',
      op: op2,
      createdAt: daysFromNow(-14),
    },
    {
      key: 'batch-12',
      cropKey: 'crop-5',
      title: 'November Early Aman Kataribhog Lot',
      description:
        'Completed autumn harvest of Dinajpur Kataribhog rice delivered to all confirmed buyers.',
      image:
        'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&q=80',
      district: 'Dinajpur',
      harvestDate: dateOnly(-26),
      totalKg: 450,
      availableKg: 150,
      pricePerKg: 110,
      minOrderKg: 10,
      deliveryCharge: 130,
      status: 'delivered',
      op: op1,
      createdAt: daysFromNow(-43),
    },
    {
      key: 'batch-13',
      cropKey: 'crop-4',
      title: 'Munshiganj Late-November Potato Harvest',
      description:
        'Early-season Munshiganj potatoes harvested in November and delivered across Dhaka division.',
      image:
        'https://images.unsplash.com/photo-1560493676-04071c5f467b?auto=format&fit=crop&w=800&q=80',
      district: 'Munshiganj',
      harvestDate: dateOnly(-19),
      totalKg: 500,
      availableKg: 200,
      pricePerKg: 45,
      minOrderKg: 10,
      deliveryCharge: 100,
      status: 'delivered',
      op: op2,
      createdAt: daysFromNow(-38),
    },
    {
      key: 'batch-14',
      cropKey: 'crop-2',
      title: 'Madhupur Hill Plot Pineapple Lot #14',
      description:
        'Cancelled due to unseasonal hailstorm affecting plot quality prior to harvest.',
      image:
        'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?auto=format&fit=crop&w=800&q=80',
      district: 'Tangail',
      harvestDate: dateOnly(9),
      totalKg: 220,
      availableKg: 205,
      pricePerKg: 90,
      minOrderKg: 5,
      deliveryCharge: 100,
      status: 'cancelled',
      op: op1,
      createdAt: daysFromNow(-17),
    },
  ];

  const batchMap = new Map();
  const batchDocs = batchesDef.map((b) => {
    const crop = cropMap.get(b.cropKey);
    const _id = new ObjectId();
    const doc = {
      _id,
      cropId: crop._id,
      cropName: crop.name,
      category: crop.category,
      title: b.title,
      description: b.description,
      image: b.image,
      district: b.district,
      harvestDate: b.harvestDate,
      totalKg: b.totalKg,
      availableKg: b.availableKg,
      pricePerKg: b.pricePerKg,
      minOrderKg: b.minOrderKg,
      deliveryCharge: b.deliveryCharge,
      status: b.status,
      operatorName: b.op.name,
      operatorEmail: b.op.email,
      farmName: b.op.farmName,
      createdAt: b.createdAt,
      updatedAt: b.createdAt,
    };
    batchMap.set(b.key, doc);
    return doc;
  });

  await Batch.insertMany(batchDocs);

  const buyer1 = userMap.get('buyer-1');
  const buyer2 = userMap.get('buyer-2');
  const buyer3 = userMap.get('buyer-3');

  const ordersDef = [
    {
      key: 'order-1',
      batchKey: 'batch-1',
      buyer: buyer1,
      quantityKg: 20,
      status: 'confirmed',
      paymentStatus: 'paid',
      tranId: 'KH-SEED-001',
      createdAt: daysFromNow(-3),
    },
    {
      key: 'order-2',
      batchKey: 'batch-9',
      buyer: buyer2,
      quantityKg: 10,
      status: 'confirmed',
      paymentStatus: 'paid',
      tranId: 'KH-SEED-002',
      createdAt: daysFromNow(-4),
    },
    {
      key: 'order-3',
      batchKey: 'batch-10',
      buyer: buyer1,
      quantityKg: 15,
      status: 'dispatched',
      paymentStatus: 'paid',
      tranId: 'KH-SEED-003',
      createdAt: daysFromNow(-6),
    },
    {
      key: 'order-4',
      batchKey: 'batch-11',
      buyer: buyer3,
      quantityKg: 4,
      status: 'dispatched',
      paymentStatus: 'paid',
      tranId: 'KH-SEED-004',
      createdAt: daysFromNow(-5),
    },
    {
      key: 'order-5',
      batchKey: 'batch-12',
      buyer: buyer1,
      quantityKg: 25,
      status: 'delivered',
      paymentStatus: 'paid',
      tranId: 'KH-SEED-005',
      createdAt: daysFromNow(-30),
    },
    {
      key: 'order-6',
      batchKey: 'batch-13',
      buyer: buyer2,
      quantityKg: 30,
      status: 'delivered',
      paymentStatus: 'paid',
      tranId: 'KH-SEED-006',
      createdAt: daysFromNow(-23),
    },
    {
      key: 'order-7',
      batchKey: 'batch-14',
      buyer: buyer1,
      quantityKg: 15,
      status: 'cancelled',
      paymentStatus: 'refund_pending',
      tranId: 'KH-SEED-007',
      createdAt: daysFromNow(-8),
    },
    {
      key: 'order-8',
      batchKey: 'batch-2',
      buyer: buyer2,
      quantityKg: 10,
      status: 'failed',
      paymentStatus: 'unpaid',
      tranId: 'KH-SEED-008',
      createdAt: daysFromNow(-2),
    },
    {
      key: 'order-9',
      batchKey: 'batch-3',
      buyer: buyer3,
      quantityKg: 12,
      status: 'pending',
      paymentStatus: 'unpaid',
      tranId: 'KH-SEED-009',
      createdAt: daysFromNow(-1),
    },
    {
      key: 'order-10',
      batchKey: 'batch-4',
      buyer: buyer3,
      quantityKg: 15,
      status: 'cancelled',
      paymentStatus: 'unpaid',
      tranId: 'KH-SEED-010',
      createdAt: daysFromNow(-7),
    },
  ];

  const orderMap = new Map();
  const orderDocs = ordersDef.map((o) => {
    const batch = batchMap.get(o.batchKey);
    const totalAmount = o.quantityKg * batch.pricePerKg + batch.deliveryCharge;
    const _id = new ObjectId();
    const doc = {
      _id,
      batchId: batch._id,
      batchTitle: batch.title,
      cropName: batch.cropName,
      image: batch.image,
      harvestDate: batch.harvestDate,
      operatorEmail: batch.operatorEmail,
      farmName: batch.farmName,
      buyerName: o.buyer.name,
      buyerEmail: o.buyer.email,
      buyerPhone: o.buyer.phone,
      deliveryAddress: o.buyer.address,
      deliveryDistrict: o.buyer.district,
      quantityKg: o.quantityKg,
      pricePerKg: batch.pricePerKg,
      deliveryCharge: batch.deliveryCharge,
      totalAmount,
      status: o.status,
      paymentStatus: o.paymentStatus,
      tranId: o.tranId,
      createdAt: o.createdAt,
      updatedAt: o.createdAt,
    };
    orderMap.set(o.key, doc);
    return doc;
  });

  await Order.insertMany(orderDocs);

  const paymentsDef = [
    { orderKey: 'order-1', valId: 'VAL-SEED-001', status: 'VALID', cardType: 'bKash' },
    { orderKey: 'order-2', valId: 'VAL-SEED-002', status: 'VALID', cardType: 'Nagad' },
    { orderKey: 'order-3', valId: 'VAL-SEED-003', status: 'VALID', cardType: 'VISA' },
    { orderKey: 'order-4', valId: 'VAL-SEED-004', status: 'VALID', cardType: 'bKash' },
    { orderKey: 'order-5', valId: 'VAL-SEED-005', status: 'VALID', cardType: 'Mastercard' },
    { orderKey: 'order-6', valId: 'VAL-SEED-006', status: 'VALID', cardType: 'Nagad' },
    { orderKey: 'order-7', valId: 'VAL-SEED-007', status: 'VALID', cardType: 'bKash' },
    { orderKey: 'order-8', valId: '', status: 'FAILED', cardType: 'VISA' },
    { orderKey: 'order-10', valId: '', status: 'CANCELLED', cardType: 'Rocket' },
  ];

  const paymentDocs = paymentsDef.map((p) => {
    const order = orderMap.get(p.orderKey);
    const createdAt = new Date(order.createdAt.getTime() + 2 * 60 * 1000);
    return {
      _id: new ObjectId(),
      orderId: order._id,
      batchId: order.batchId,
      tranId: order.tranId,
      valId: p.valId,
      amount: order.totalAmount,
      currency: 'BDT',
      status: p.status,
      cardType: p.cardType,
      buyerEmail: order.buyerEmail,
      operatorEmail: order.operatorEmail,
      cropName: order.cropName,
      createdAt,
      updatedAt: createdAt,
    };
  });

  await Payment.insertMany(paymentDocs);

  console.log(
    `Seeded ${userDocs.length} users, ${cropDocs.length} crops, ${batchDocs.length} batches, ${orderDocs.length} orders, ${paymentDocs.length} payments.`
  );
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

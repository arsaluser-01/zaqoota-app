import { CURRENCY_CODE } from './currency';
import { PublicMenuResponse } from '../types/menu';

export const DEMO_MENU: PublicMenuResponse = {
  restaurant: {
    name: 'Daavaro Grill & Kitchen',
    logo_path: null,
    currency: CURRENCY_CODE,
    slogan: 'Artisanal Hearth, Flame & Flavor',
    cover_path: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
    branding_mode: 'restaurant_first',
  },
  promotions: [
    {
      id: 'promo-1',
      title: "Chef's Special Tasting Menu",
      subtitle: 'Complimentary pairing beverage with every Signature entrée',
      image_path: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
      is_active: true,
      sort_order: 1,
    },
    {
      id: 'promo-2',
      title: 'Artisan Happy Hour',
      subtitle: '25% off all craft mocktails and iced coolers between 4–7 PM',
      image_path: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80',
      is_active: true,
      sort_order: 2,
    },
  ],
  categories: [
    { id: 'cat-1', name: 'Signature Dishes' },
    { id: 'cat-2', name: 'Appetizers' },
    { id: 'cat-3', name: 'Sides & Greens' },
    { id: 'cat-4', name: 'Beverages' },
  ],
  items: [
    {
      id: 'dish-1',
      category_id: 'cat-1',
      name: 'Truffle Angus Burger',
      description:
        'Chargrilled premium Angus beef patty, melted aged gruyère, black truffle aioli, baby arugula on toasted brioche.',
      price: 1850,
      poster_path:
        'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
      glb_path:
        'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Avocado/glTF-Binary/Avocado.glb',
      usdz_path: null,
      ingredients: 'Prime Angus Beef, Aged Gruyère, Truffle Aioli, Baby Arugula, Artisanal Brioche Bun',
      portion_size: 'Single 220g Patty',
      preparation_time_minutes: 15,
      is_archived: false,
      photos: [
        {
          id: 'demo-photo-1-1',
          storage_path: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
          url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
          sort_order: 1,
        },
        {
          id: 'demo-photo-1-2',
          storage_path: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80',
          url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80',
          sort_order: 2,
        },
        {
          id: 'demo-photo-1-3',
          storage_path: 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=800&q=80',
          url: 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=800&q=80',
          sort_order: 3,
        },
      ],
    },
    {
      id: 'dish-2',
      category_id: 'cat-1',
      name: 'Wood-Fired Margherita Pizza',
      description:
        'San Marzano tomato sauce, fresh buffalo mozzarella, hand-torn basil leaves, cold-pressed olive oil, sourdough crust.',
      price: 1600,
      poster_path:
        'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=800&q=80',
      glb_path:
        'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Avocado/glTF-Binary/Avocado.glb',
      usdz_path: null,
      ingredients: 'San Marzano Tomatoes, Buffalo Mozzarella, Fresh Basil, EVOO, 48hr Fermented Sourdough',
      portion_size: '12-inch (6 Slices)',
      preparation_time_minutes: 12,
      is_archived: false,
      photos: [
        {
          id: 'demo-photo-2-1',
          storage_path: 'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=800&q=80',
          url: 'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=800&q=80',
          sort_order: 1,
        },
        {
          id: 'demo-photo-2-2',
          storage_path: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=800&q=80',
          url: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=800&q=80',
          sort_order: 2,
        },
      ],
    },
    {
      id: 'dish-3',
      category_id: 'cat-2',
      name: 'Crispy Calamari Fritti',
      description:
        'Lightly dusted tender squid tubes and tentacles, roasted garlic aioli, charred lemon wedge, smoked sea salt.',
      price: 1350,
      poster_path:
        'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80',
      glb_path: null,
      usdz_path: null,
      ingredients: 'Wild-caught Squid, Semolina Crust, Garlic Aioli, Fresh Parsley, Charred Lemon',
      portion_size: 'Appetizer Platter (200g)',
      preparation_time_minutes: 10,
      is_archived: false,
      photos: [],
    },
    {
      id: 'dish-4',
      category_id: 'cat-2',
      name: 'Charred Burrata & Peach Salad',
      description:
        'Creamy Pugliese burrata, grilled seasonal peaches, wild rocket, 12-year balsamic glaze, toasted pine nuts.',
      price: 1400,
      poster_path:
        'https://images.unsplash.com/photo-1592417817098-8f3d69109853?auto=format&fit=crop&w=800&q=80',
      glb_path: null,
      usdz_path: null,
      ingredients: 'Pugliese Burrata, White Peaches, Wild Arugula, Balsamic Reduction, Pine Nuts',
      portion_size: 'Sharable (Serves 2)',
      preparation_time_minutes: 8,
      is_archived: false,
      photos: [],
    },
    {
      id: 'dish-5',
      category_id: 'cat-3',
      name: 'Truffle Parmesan Hand-Cut Fries',
      description:
        'Double-cooked Russet potatoes, white truffle essence, 24-month Parmigiano-Reggiano, fresh chives.',
      price: 850,
      poster_path:
        'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
      glb_path: null,
      usdz_path: null,
      ingredients: 'Russet Potatoes, White Truffle Oil, Parmigiano-Reggiano, Fresh Chives, Sea Salt',
      portion_size: 'Bowl (300g)',
      preparation_time_minutes: 8,
      is_archived: false,
      photos: [],
    },
    {
      id: 'dish-6',
      category_id: 'cat-4',
      name: 'Iced Blood Orange Botanical Cooler',
      description:
        'Cold-pressed blood orange juice, sparkling mineral water, crushed mint sprigs, rosemary syrup.',
      price: 650,
      poster_path:
        'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80',
      glb_path:
        'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/WaterBottle/glTF-Binary/WaterBottle.glb',
      usdz_path: null,
      ingredients: 'Blood Orange, Rosemary Botanical Syrup, Sparkling Soda, Fresh Mint',
      portion_size: '16 oz Glass',
      preparation_time_minutes: 4,
      is_archived: false,
      photos: [],
    },
    {
      id: 'dish-7',
      category_id: 'cat-4',
      name: 'Cold Brew Reserve Coffee',
      description:
        'Slow-steeped Ethiopian Yirgacheffe single-origin beans, velvety dark chocolate notes, poured over ice sphere.',
      price: 550,
      poster_path:
        'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=800&q=80',
      glb_path: null,
      usdz_path: null,
      ingredients: '100% Ethiopian Arabica Coffee, Filtered Spring Water',
      portion_size: '12 oz Glass',
      preparation_time_minutes: 3,
      is_archived: false,
      photos: [],
    },
  ],
};

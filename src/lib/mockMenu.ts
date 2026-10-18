import { PublicMenuResponse } from '../types/menu';

export const DEMO_MENU: PublicMenuResponse = {
  restaurant: {
    name: 'Zaqoota Grill & Kitchen',
    logo_path: null,
    currency: '$',
  },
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
      price: 18.5,
      poster_path:
        'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80',
      // High-poly interactive 3D model with AR support
      glb_path:
        'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Avocado/glTF-Binary/Avocado.glb',
      usdz_path:
        'https://modelviewer.dev/shared-assets/models/Astronaut.usdz',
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
      price: 16.0,
      poster_path:
        'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=800&q=80',
      glb_path:
        'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Avocado/glTF-Binary/Avocado.glb',
      usdz_path: null,
      photos: [
        {
          id: 'demo-photo-2-1',
          storage_path: 'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=800&q=80',
          url: 'https://images.unsplash.com/photo-1604382355076-af4b0eb60143?auto=format&fit=crop&w=800&q=80',
          sort_order: 1,
        },
        {
          id: 'demo-photo-2-2',
          storage_path: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
          url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
          sort_order: 2,
        },
      ],
    },
    {
      id: 'dish-3',
      category_id: 'cat-1',
      name: 'Seared Atlantic Salmon',
      description:
        'Crisp-skin salmon fillet with lemon herb butter, grilled asparagus spears, and parsnip purée.',
      price: 24.0,
      poster_path:
        'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=80',
      glb_path: null, // 2D photo only fallback
      usdz_path: null,
    },
    {
      id: 'dish-4',
      category_id: 'cat-2',
      name: 'Crispy Calamari Fritti',
      description:
        'Tender flash-fried squid rings with smoked paprika sea salt, charred lemon wedge, and spicy roasted garlic dip.',
      price: 12.5,
      poster_path:
        'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=800&q=80',
      glb_path: null,
      usdz_path: null,
    },
    {
      id: 'dish-5',
      category_id: 'cat-2',
      name: 'Charred Herb Avocado',
      description:
        'Flame-kissed Haas avocado half filled with lime-cured tomato salsa, cilantro blossom, and artisan pita crackers.',
      price: 11.0,
      poster_path:
        'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
      glb_path:
        'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Avocado/glTF-Binary/Avocado.glb',
      usdz_path:
        'https://modelviewer.dev/shared-assets/models/Astronaut.usdz',
    },
    {
      id: 'dish-6',
      category_id: 'cat-3',
      name: 'Truffle & Parmesan Fries',
      description:
        'Hand-cut golden Idaho potatoes tossed in white truffle essence, freshly grated Reggiano, and rosemary salt.',
      price: 8.5,
      poster_path:
        'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
      glb_path: null,
      usdz_path: null,
    },
    {
      id: 'dish-7',
      category_id: 'cat-4',
      name: 'Yuzu Botanical Spritz',
      description:
        'Japanese yuzu citrus, sparkling mountain spring water, fresh mint leaves, and elderflower syrup.',
      price: 6.5,
      poster_path:
        'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80',
      glb_path:
        'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/WaterBottle/glTF-Binary/WaterBottle.glb',
      usdz_path: null,
    },
  ],
};

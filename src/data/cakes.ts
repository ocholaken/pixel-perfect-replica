export type Cake = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  category: "Signature" | "Fruita & Fresh" | "Luxury" | "Classic";
  image_url: string;
  badge?: "Bestseller" | "Luxury" | "New";
  flavours: string[];
  sizes: string[];
  sweetness: "Light" | "Balanced" | "Rich";
  frosting: string;
};

export const CAKES: Cake[] = [
  { id: "shelly-b-crown", slug: "shelly-b-crown", name: "Lilac Pearl Crown Princess Birthday Cake", description: "Lilac to Yellow Ombre Buttercream, Gold Crown Topper, Gold Happy Birthday Plaque, Pastel Balls", price: 2000, category: "Signature", image_url: "/cakes/shelly-b-crown.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "dad-at-55-teal", slug: "dad-at-55-teal", name: "Royal Teal & Gold Fault-Line Milestone CakeS", description: "White & Teal Fault-Line Buttercream, Gold Palm Leaf, Gold Balls, Gold Milestone Topper", price: 2000, category: "Signature", image_url: "/cakes/dad-at-55-teal.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "dennis-blue-gold", slug: "dennis-blue-gold", name: "Navy Blue & Gold Fault-Line Cake", description: "White & Navy Fault-Line Buttercream, Gold Leaf Edge, Gold Spheres, Gold Palm Fan", price: 3000, category: "Signature", image_url: "/cakes/dennis-blue-gold.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "selecta-garden", slug: "selecta-garden", name: "Mint & Yellow Crown Celebration Cake", description: "White Buttercream, Green & Yellow Rosette Piping, Gold Crown Topper, Gold Dragees", price: 2000, category: "Signature", image_url: "/cakes/selecta-garden.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "mitos-2025", slug: "mitos-2025", name: "SS & Sky-Blue Watercolour Cake", description: "White & Sky-Blue Watercolour Buttercream, Red & White Roses, Framed Gold Topper", price: 3000, category: "Signature", image_url: "/cakes/mitos-2025.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "ameizing-mum", slug: "ameizing-mum", name: "Ameizing Mum Tribute Cake", description: "Single-Tier White Buttercream, Script Message Plaques, Grey & White Spheres, Cream Rose", price: 3000, category: "Signature", image_url: "/cakes/ameizing-mum.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "teresa-love", slug: "teresa-love", name: "Teresa Black & Gold Tribute Cake", description: "Tall White Buttercream, Gold Leaf, Black & Gold Chocolate Spheres, Personalised Topper", price: 3000, category: "Signature", image_url: "/cakes/teresa-love.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "erica-daisy", slug: "erica-daisy", name: "Erica Pink Daisy Birthday Cake", description: "Single-Tier Buttercream, Pink Gerbera Daisies, Gold Script Topper, Pastel Finish", price: 2000, category: "Signature", image_url: "/cakes/erica-daisy.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "ee-teal-wedding", slug: "ee-teal-wedding", name: "E & E Teal & Gold Royal Wedding Cake", description: "3-Tier + 2 Side Cakes, Teal & White Fondant, Gold Leaf, Pampas Grass, Crystal Base", price: 28000, category: "Luxury", image_url: "/cakes/ee-teal-wedding.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "pb-peach-wedding", slug: "pb-peach-wedding", name: "P & B Peach Blush Wedding Tower", description: "3-Tier + 4 Mini Cakes, Peach & White Fondant, Crystal Stand, Luxury Dessert Table Set", price: 25000, category: "Luxury", image_url: "/cakes/pb-peach-wedding.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "rm-white-wedding", slug: "rm-white-wedding", name: "R & M Classic White Drape Wedding Cake", description: "3-Tier White Fondant, Hand-Draped Fondant Swag, Monogram Topper, Minimalist Luxury", price: 18000, category: "Luxury", image_url: "/cakes/rm-white-wedding.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "tra", slug: "tra", name: "Tra Blush Rose Celebration Cake", description: "Single-Tier Blush Buttercream, Hand-Piped Rosettes, Fresh Roses, Pearl Dragees", price: 3000, category: "Signature", image_url: "/cakes/Tra.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "red-velvet", slug: "red-velvet", name: "Red Velvet Cake", description: "Moist red velvet layers filled and topped with smooth cream cheese frosting.", price: 3000, category: "Classic", image_url: "/cakes/Red Velvet Cake.jpg.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "vanilla-berry", slug: "vanilla-berry", name: "Vanilla Berry Fresh Cream Cake", description: "Vanilla cream cake topped with fresh strawberries, blueberries, and raspberries.", price: 3000, category: "Fruita & Fresh", image_url: "/cakes/vanilla-berry.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "graduation", slug: "graduation", name: "Black & Gold Graduation Cake", description: "Black and gold graduation cake with cap topper and gold confetti.", price: 3000, category: "Signature", image_url: "/cakes/graduation.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "custom-floral", slug: "custom-floral", name: "White Floral Luxury Cake", description: "White luxury cake with cascading pink and white roses and edible gold leaf.", price: 3000, category: "Luxury", image_url: "/cakes/custom-floral.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "cupcakes", slug: "cupcakes", name: "Rose Gold Luxury Cupcakes - Box of 6", description: "Box of 6 pink, white, and gold frosted cupcakes with roses and gold pearls.", price: 1800, category: "Classic", image_url: "/cakes/cupcakes.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "mint-cake", slug: "mint-cake", name: "Mint Cake", description: "Soft mint-flavoured cake finished with smooth buttercream frosting.", price: 3000, category: "Classic", image_url: "/cakes/Mint Cake.jpg.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "chocolate-cake", slug: "chocolate-cake", name: "Chocolate Cake", description: "Rich chocolate cake layered and finished with smooth chocolate frosting.", price: 3000, category: "Classic", image_url: "/cakes/Chocolate Cake,jpg.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
  { id: "vanilla-cake", slug: "vanilla-cake", name: "Vanilla Cake", description: "Soft vanilla sponge finished with smooth vanilla buttercream frosting.", price: 3000, category: "Classic", image_url: "/cakes/Vanilla Cake.jpg.jpg", flavours: [], sizes: [], sweetness: "Balanced", frosting: "Custom" },
];

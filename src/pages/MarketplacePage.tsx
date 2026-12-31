import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  ShoppingBag,
  Store,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Package,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { PAYMENT_ADAPTERS } from '@/data/fallbackCatalogue';
import type { CartItemRow, CatalogueItem, OrderRecord, SellerProfile } from '@/types/mireva';

export function MarketplacePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'cart' | 'orders' | 'seller'>('cart');
  const [cart, setCart] = useState<CartItemRow[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [selectedGateway, setSelectedGateway] = useState<string>('jazzcash');
  const [shippingCity, setShippingCity] = useState('Lahore');
  const [shippingAddress, setShippingAddress] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);

  // Seller application state
  const [sellerForm, setSellerForm] = useState({
    brand_name: '',
    business_type: 'Boutique / Fashion House',
    city: 'Lahore',
    phone: '',
    website: '',
    description: '',
  });

  const loadData = useCallback(async () => {
    if (!user) return;
    const [{ data: cartData }, { data: orderData }, { data: sellerData }] = await Promise.all([
      supabase
        .from('mireva_cart_items')
        .select('*, item:mireva_catalogue_items(*)')
        .eq('user_id', user.id),
      supabase
        .from('mireva_orders')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase.from('mireva_sellers').select('*').eq('user_id', user.id).maybeSingle(),
    ]);

    if (cartData) setCart(cartData as unknown as CartItemRow[]);
    if (orderData) setOrders(orderData as OrderRecord[]);
    if (sellerData) setSeller(sellerData as SellerProfile);
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const subtotal = cart.reduce(
    (sum, row) => sum + Number((row.item as CatalogueItem | undefined)?.price_pkr || 0) * row.quantity,
    0
  );
  const shipping = subtotal > 0 ? 450 : 0;
  const total = subtotal + shipping;

  const removeCartItem = async (id: string) => {
    await supabase.from('mireva_cart_items').delete().eq('id', id);
    setCart((prev) => prev.filter((c) => c.id !== id));
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || cart.length === 0) return;
    if (!shippingAddress.trim()) {
      toast.error('Please enter your delivery address.');
      return;
    }

    setPlacingOrder(true);
    const orderNumber = `MRV-${Date.now().toString(36).toUpperCase()}`;
    const orderItems = cart.map((c) => ({
      itemId: c.catalogue_item_id,
      name: c.item?.name || 'Catalogue Piece',
      price_pkr: Number(c.item?.price_pkr || 0),
      quantity: c.quantity,
      color: c.selected_color,
      size: c.selected_size,
      image_url: c.item?.image_url || '',
    }));

    // Honest payment handling: never claim fake payment success!
    const { error } = await supabase.from('mireva_orders').insert({
      user_id: user.id,
      order_number: orderNumber,
      status: 'awaiting_gateway_config',
      payment_provider: selectedGateway,
      payment_status: 'requires_gateway_setup',
      subtotal_pkr: subtotal,
      shipping_pkr: shipping,
      total_pkr: total,
      shipping_address: { city: shippingCity, address: shippingAddress.trim() },
      items: orderItems,
    });

    if (error) {
      toast.error(error.message);
      setPlacingOrder(false);
      return;
    }

    await supabase.from('mireva_cart_items').delete().eq('user_id', user.id);
    toast.info(
      `Order draft ${orderNumber} recorded (Unpaid — Awaiting live ${selectedGateway.toUpperCase()} merchant credentials). No charge was made.`
    );
    setPlacingOrder(false);
    setTab('orders');
    await loadData();
  };

  const handleSellerApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !sellerForm.brand_name.trim()) return;
    const { error } = await supabase.from('mireva_sellers').insert({
      user_id: user.id,
      ...sellerForm,
      verification_status: 'pending',
    });
    if (error) toast.error(error.message);
    else {
      toast.success('Seller verification application submitted for Admin approval');
      await loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Luxury Fashion &amp; Fabric Marketplace
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            Marketplace, Bag &amp; Seller Portal
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Manage your shopping bag, order drafts, configurable Pakistani &amp; international payment adapters, and verified seller storefront.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-[#121216] p-1">
          {(
            [
              ['cart', `Shopping Bag (${cart.length})`],
              ['orders', `Orders (${orders.length})`],
              ['seller', 'Seller Portal'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                tab === k ? 'bg-[#D4AE60] text-[#0B0B0D]' : 'text-[#C8B9A3] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Honest Payment Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <p>
          <strong>Payment Gateway Transparency:</strong> Payment adapters for JazzCash, Easypaisa, PayFast/Raast, and Stripe are architecturally prepared. Live charges remain disabled until merchant credentials are configured; orders are saved transparently as <em>Unpaid / Awaiting Gateway Setup</em>.
        </p>
      </div>

      {tab === 'cart' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            {cart.length === 0 ? (
              <div className="atelier-card rounded-2xl p-10 text-center space-y-3">
                <ShoppingBag className="h-8 w-8 text-[#D4AE60]/60 mx-auto" />
                <p className="font-editorial text-2xl text-[#FBF7F0]">Your Shopping Bag Is Empty</p>
                <p className="text-xs text-[#9C9386]">
                  Explore the MIRÉVA Catalogue to add Pakistani couture, unstitched fabrics, or accessories.
                </p>
              </div>
            ) : (
              cart.map((row) => (
                <div
                  key={row.id}
                  className="atelier-card rounded-2xl p-4 flex items-center gap-4"
                >
                  <img
                    src={row.item?.image_url || '/assets/brand/mireva-emblem.webp'}
                    alt={row.item?.name || 'Item'}
                    className="h-20 w-16 rounded-xl object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-editorial text-lg font-semibold text-[#FBF7F0] truncate">
                      {row.item?.name}
                    </h3>
                    <p className="text-xs text-[#9C9386]">
                      Color: {row.selected_color} · Size: {row.selected_size} · Qty: {row.quantity}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#E2C37E]">
                      PKR {(Number(row.item?.price_pkr || 0) * row.quantity).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCartItem(row.id)}
                    className="rounded-lg p-2 text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleCheckout} className="lg:col-span-5 atelier-card-gold rounded-2xl p-5 space-y-4">
            <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0] flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#D4AE60]" /> Checkout &amp; Payment Adapter
            </h2>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Subtotal</span>
                <span>PKR {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Insured Courier Shipping</span>
                <span>PKR {shipping.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-semibold text-[#E2C37E]">
                <span>Total</span>
                <span>PKR {total.toLocaleString()}</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[#C8B9A3]">Select Payment Gateway Adapter</label>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_ADAPTERS.map((pg) => (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => setSelectedGateway(pg.id)}
                    className={`rounded-xl border p-2.5 text-start text-[11px] cursor-pointer ${
                      selectedGateway === pg.id
                        ? 'border-[#D4AE60] bg-[#D4AE60]/15 text-[#F0D9A7]'
                        : 'border-white/10 bg-[#0B0B0D] text-[#C8B9A3]'
                    }`}
                  >
                    <p className="font-semibold">{pg.name}</p>
                    <p className="text-[10px] opacity-75">{pg.region}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <input
                value={shippingCity}
                onChange={(e) => setShippingCity(e.target.value)}
                placeholder="City (Lahore / Islamabad / Karachi)"
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Full shipping address"
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={cart.length === 0 || placingOrder}
              className="btn-gold w-full rounded-xl py-3 text-xs cursor-pointer"
            >
              {placingOrder ? 'Recording Order Draft...' : 'Save Order Draft (Unpaid — Gateway Setup Required)'}
            </button>
          </form>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="atelier-card rounded-2xl p-10 text-center space-y-2">
              <Package className="h-8 w-8 text-[#D4AE60]/60 mx-auto" />
              <p className="text-sm text-[#9C9386]">No orders recorded yet.</p>
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="atelier-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-xs text-[#D4AE60]">{ord.order_number}</p>
                  <p className="text-sm font-medium text-[#FBF7F0]">
                    {ord.items.length} item(s) · PKR {Number(ord.total_pkr).toLocaleString()}
                  </p>
                  <p className="text-xs text-[#8E8578]">
                    Adapter: {ord.payment_provider.toUpperCase()} · {new Date(ord.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="text-end space-y-1">
                  <span className="inline-block rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-0.5 text-[11px] text-amber-200">
                    {ord.payment_status.replace(/_/g, ' ')}
                  </span>
                  <p className="text-[11px] text-[#9C9386] capitalize">Status: {ord.status.replace(/_/g, ' ')}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'seller' && (
        <div className="atelier-card-gold rounded-2xl p-6 max-w-2xl space-y-4">
          <div className="flex items-center gap-2 text-[#E2C37E]">
            <Store className="h-5 w-5" />
            <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
              MIRÉVA Verified Designer &amp; Seller Storefront
            </h2>
          </div>

          {seller ? (
            <div className="rounded-xl border border-white/10 bg-[#0B0B0D] p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-editorial text-xl text-[#FBF7F0]">{seller.brand_name}</p>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AE60]/15 px-3 py-1 text-[11px] uppercase text-[#E2C37E]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {seller.verification_status}
                </span>
              </div>
              <p className="text-[#C8B9A3]">{seller.business_type} · {seller.city}</p>
              <p className="text-[#9C9386]">{seller.description}</p>
              <p className="pt-2 text-[11px] text-amber-200">
                {seller.verification_status === 'approved'
                  ? 'Your seller account is approved to publish couture & fabric listings.'
                  : 'Your application is queued for review in the MIRÉVA Admin Control Center.'}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSellerApply} className="space-y-3">
              <p className="text-xs text-[#C8B9A3]">
                Apply to list original Pakistani fashion collections, bridal ateliers, or unstitched textile suites on MIRÉVA Marketplace.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={sellerForm.brand_name}
                  onChange={(e) => setSellerForm({ ...sellerForm, brand_name: e.target.value })}
                  placeholder="Brand / Boutique Name *"
                  className="input-atelier rounded-xl px-3 py-2 text-xs"
                />
                <input
                  value={sellerForm.business_type}
                  onChange={(e) => setSellerForm({ ...sellerForm, business_type: e.target.value })}
                  placeholder="Business Type"
                  className="input-atelier rounded-xl px-3 py-2 text-xs"
                />
                <input
                  value={sellerForm.city}
                  onChange={(e) => setSellerForm({ ...sellerForm, city: e.target.value })}
                  placeholder="City"
                  className="input-atelier rounded-xl px-3 py-2 text-xs"
                />
                <input
                  value={sellerForm.phone}
                  onChange={(e) => setSellerForm({ ...sellerForm, phone: e.target.value })}
                  placeholder="Business Contact Number"
                  className="input-atelier rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <textarea
                rows={3}
                value={sellerForm.description}
                onChange={(e) => setSellerForm({ ...sellerForm, description: e.target.value })}
                placeholder="Describe your collections, craftsmanship, and fulfillment capabilities..."
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              />
              <button type="submit" className="btn-gold rounded-xl px-6 py-2.5 text-xs cursor-pointer">
                Submit Seller Verification Request
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

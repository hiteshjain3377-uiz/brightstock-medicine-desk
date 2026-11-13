import { useState, useEffect } from "react";
import { Plus, Minus, Trash2, Phone, User, MapPin, FileText, Globe } from "lucide-react";
import { splitGstFromTaxable } from "@/lib/order-math";
import { round2 } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { useCurrency } from "@/hooks/useCurrency";
import { fireAddonEvent } from "@/lib/addon-webhooks";
import { DEFAULT_PROMOTION_CODE, defaultPromotionDiscount, defaultPromotionLabel, type DefaultPromotion } from "@/lib/default-promotion";

interface CatalogItem {
  id: string;
  name: string;
  price: number;
  category_id: string;
}

interface Category {
  id: string;
  name: string;
}

interface OrderItem {
  catalogItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

interface ManualPlatformOrderProps {
  storeId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOrderCreated: () => void;
}

export const ManualPlatformOrder = ({
  storeId,
  open,
  onOpenChange,
  onOrderCreated,
}: ManualPlatformOrderProps) => {
  const cs = useCurrency(storeId);

  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [aggregators, setAggregators] = useState<{ id: string; name: string }[]>([]);

  // Form state
  const [platform, setPlatform] = useState<string>("");
  const [platformOrderId, setPlatformOrderId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderType, setOrderType] = useState<string>("delivery");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [gstPercentage, setGstPercentage] = useState(5);
  const [defaultPromotion, setDefaultPromotion] = useState<DefaultPromotion | null>(null);

  useEffect(() => {
    if (open) {
      fetchCatalogData();
      fetchStoreSettings();
      fetchAggregators();
      supabase.from("medico_promo_codes").select("is_active, discount_type, discount_value")
        .eq("store_id", storeId).eq("code", DEFAULT_PROMOTION_CODE).maybeSingle()
        .then(({ data }) => setDefaultPromotion(data));
    }
  }, [open, storeId]);

  const fetchAggregators = async () => {
    const { data } = await supabase
      .from("medico_food_aggregators")
      .select("id, name")
      .eq("store_id", storeId)
      .eq("is_active", true);
    const list = (data || []) as { id: string; name: string }[];
    setAggregators(list);
    if (list.length > 0 && !platform) {
      setPlatform(list[0].name);
    }
  };

  const fetchCatalogData = async () => {
    // Fetch categories - using 'any' to bypass Supabase types issue
    const categoriesResult: { data: Category[] | null } = await (supabase as any)
      .from("medico_catalog_categories")
      .select("id, name")
      .eq("store_id", storeId)
      .order("display_order");
    
    const { data: itemsData } = await supabase
      .from("medico_catalog_items")
      .select("id, name, price, category_id")
      .eq("store_id", storeId)
      .eq("is_available", true);

    if (categoriesResult.data) setCategories(categoriesResult.data);
    if (itemsData) setCatalogItems(itemsData as CatalogItem[]);
  };

  const fetchStoreSettings = async () => {
    const { data } = await supabase
      .from("medico_stores")
      .select("gst_percentage")
      .eq("id", storeId)
      .single();
    
    if (data?.gst_percentage) {
      setGstPercentage(data.gst_percentage);
    }
  };

  const resetForm = () => {
    setPlatform(aggregators.length > 0 ? aggregators[0].name : "");
    setPlatformOrderId("");
    setCustomerName("");
    setCustomerPhone("");
    setOrderType("delivery");
    setDeliveryAddress("");
    setSpecialInstructions("");
    setOrderItems([]);
    setSearchQuery("");
    setSelectedCategory("all");
  };

  const addItem = (item: CatalogItem) => {
    const existing = orderItems.find((i) => i.catalogItemId === item.id);
    if (existing) {
      setOrderItems(
        orderItems.map((i) =>
          i.catalogItemId === item.id
            ? { ...i, quantity: i.quantity + 1, totalPrice: round2((i.quantity + 1) * i.unitPrice) }
            : i
        )
      );
    } else {
      setOrderItems([
        ...orderItems,
        {
          catalogItemId: item.id,
          name: item.name,
          quantity: 1,
          unitPrice: item.price,
          totalPrice: item.price,
        },
      ]);
    }
  };

  const updateQuantity = (catalogItemId: string, delta: number) => {
    setOrderItems(
      orderItems
        .map((i) =>
          i.catalogItemId === catalogItemId
            ? { ...i, quantity: i.quantity + delta, totalPrice: round2((i.quantity + delta) * i.unitPrice) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (catalogItemId: string) => {
    setOrderItems(orderItems.filter((i) => i.catalogItemId !== catalogItemId));
  };

  const subtotal = round2(orderItems.reduce((sum, i) => sum + i.totalPrice, 0));
  const discountAmount = defaultPromotionDiscount(subtotal, defaultPromotion);
  const promotionLabel = defaultPromotionLabel(defaultPromotion, cs);
  const taxAmount = splitGstFromTaxable(subtotal - discountAmount, gstPercentage).totalGstAmount;
  const totalAmount = round2(subtotal - discountAmount + taxAmount);

  const filteredItems = catalogItems.filter((item) => {
    const matchesCategory = selectedCategory === "all" || item.category_id === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleSubmit = async () => {
    if (orderItems.length === 0) {
      toast({ title: "Please add at least one item", variant: "destructive" });
      return;
    }

    setIsLoading(true);

    try {
      // Get today's order count for order number
      const today = new Date().toISOString().split("T")[0];
      const { count } = await supabase
        .from("medico_orders")
        .select("*", { count: "exact", head: true })
        .eq("store_id", storeId)
        .gte("created_at", `${today}T00:00:00`);

      const orderNumber = `${platform.toUpperCase().slice(0, 3)}-${String((count || 0) + 1).padStart(3, "0")}`;

      // Create order
      const { data: order, error: orderError } = await supabase
        .from("medico_orders")
        .insert({
          store_id: storeId,
          order_number: orderNumber,
          customer_name: customerName || null,
          customer_phone: customerPhone || null,
          order_type: orderType,
          status: "pending",
          subtotal,
          tax_amount: taxAmount,
          discount_amount: discountAmount,
          promo_discount: discountAmount,
          promo_code: promotionLabel || null,
          total_amount: totalAmount,
          payment_status: "pending",
          special_instructions: specialInstructions || null,
          delivery_address: orderType === "delivery" ? deliveryAddress : null,
          is_online_order: true,
          online_platform: platform,
        })
        .select()
        .single();

      if (orderError) throw orderError;

      // Create order items
      const itemsToInsert = orderItems.map((item) => ({
        order_id: order.id,
        catalog_item_id: item.catalogItemId,
        item_name: item.name,
        quantity: item.quantity,
        unit_price: item.unitPrice,
        total_price: item.totalPrice,
        status: "pending",
      }));

      const { error: itemsError } = await supabase.from("medico_order_items").insert(itemsToInsert);

      if (itemsError) throw itemsError;

      void fireAddonEvent(storeId, "order.created", {
        order_id: order.id,
        order_number: orderNumber,
        order_type: orderType,
        status: "pending",
        payment_status: "pending",
        subtotal,
        tax_amount: taxAmount,
        discount_amount: discountAmount,
        promo_discount: discountAmount,
        promo_code: promotionLabel || null,
        total_amount: totalAmount,
        is_online_order: true,
        online_platform: platform,
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        delivery_address: orderType === "delivery" ? deliveryAddress : null,
        created_at: order.created_at,
        items: itemsToInsert.map((it) => ({
          item_name: it.item_name,
          quantity: it.quantity,
          unit_price: it.unit_price,
          total_price: it.total_price,
        })),
      });

      toast({ title: `${platform} order created successfully`, description: `Order #${orderNumber}` });
      resetForm();
      onOpenChange(false);
      onOrderCreated();
    } catch (error: any) {
      console.error("Error creating order:", error);
      toast({ title: "Error creating order", description: error.message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Phone className="w-5 h-5" />
            Enter Phone Order
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: Customer & Platform Info */}
          <div className="space-y-4 overflow-y-auto pr-2">
            {/* Platform Selection */}
            <div className="space-y-2">
              <Label>Platform</Label>
              <div className="flex gap-2 flex-wrap">
                {aggregators.length > 0 ? aggregators.map((agg) => (
                  <Button
                    key={agg.id}
                    type="button"
                    variant={platform === agg.name ? "default" : "outline"}
                    size="sm"
                    onClick={() => setPlatform(agg.name)}
                  >
                    <Globe className="w-4 h-4 mr-1" />
                    {agg.name}
                  </Button>
                )) : (
                  <p className="text-xs text-muted-foreground">No external platforms configured. Add them in Settings → Modules.</p>
                )}
              </div>
            </div>

            {/* Platform Order ID (optional) */}
            <div className="space-y-2">
              <Label htmlFor="platformOrderId">Platform Order ID (optional)</Label>
              <Input
                id="platformOrderId"
                placeholder="e.g., ZMT-12345"
                value={platformOrderId}
                onChange={(e) => setPlatformOrderId(e.target.value)}
              />
            </div>

            {/* Order Type */}
            <div className="space-y-2">
              <Label>Order Type</Label>
              <Select value={orderType} onValueChange={setOrderType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="delivery">Delivery</SelectItem>
                  <SelectItem value="takeaway">With Packaging</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Customer Info */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="customerName">
                  <User className="w-3 h-3 inline mr-1" />
                  Customer Name
                </Label>
                <Input
                  id="customerName"
                  placeholder="Customer name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerPhone">
                  <Phone className="w-3 h-3 inline mr-1" />
                  Phone
                </Label>
                <Input
                  id="customerPhone"
                  placeholder="Phone number"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
              </div>
            </div>

            {/* Delivery Address */}
            {orderType === "delivery" && (
              <div className="space-y-2">
                <Label htmlFor="deliveryAddress">
                  <MapPin className="w-3 h-3 inline mr-1" />
                  Delivery Address
                </Label>
                <Textarea
                  id="deliveryAddress"
                  placeholder="Full delivery address"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  rows={2}
                />
              </div>
            )}

            {/* Special Instructions */}
            <div className="space-y-2">
              <Label htmlFor="specialInstructions">
                <FileText className="w-3 h-3 inline mr-1" />
                Special Instructions
              </Label>
              <Textarea
                id="specialInstructions"
                placeholder="Any special instructions..."
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                rows={2}
              />
            </div>

            {/* Order Summary */}
            {orderItems.length > 0 && (
              <div className="bg-muted/50 rounded-lg p-3 space-y-2">
                <h4 className="font-medium text-sm">Order Summary</h4>
                <div className="space-y-1">
                  {orderItems.map((item) => (
                    <div key={item.catalogItemId} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 bg-background rounded px-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5"
                            onClick={() => updateQuantity(item.catalogItemId, -1)}
                          >
                            <Minus className="w-3 h-3" />
                          </Button>
                          <span className="w-4 text-center">{item.quantity}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5"
                            onClick={() => updateQuantity(item.catalogItemId, 1)}
                          >
                            <Plus className="w-3 h-3" />
                          </Button>
                        </div>
                        <span className="truncate max-w-[120px]">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span>{cs}{item.totalPrice.toFixed(2)}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 text-primary"
                          onClick={() => removeItem(item.catalogItemId)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="border-t pt-2 mt-2 space-y-1 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>{cs}{subtotal.toFixed(2)}</span>
                  </div>
                  {discountAmount > 0 && <div className="flex justify-between text-primary"><span>Promo ({promotionLabel})</span><span>−{cs}{discountAmount.toFixed(2)}</span></div>}
                  {(() => {
                    const g = splitGstFromTaxable(subtotal - discountAmount, gstPercentage);
                    const fp = (p: number) => (Number.isInteger(p) ? p.toString() : p.toFixed(1));
                    return (
                      <>
                        <div className="flex justify-between text-muted-foreground">
                          <span>CGST ({fp(g.cgstPercent)}%)</span>
                          <span>{cs}{g.cgstAmount.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                          <span>SGST ({fp(g.sgstPercent)}%)</span>
                          <span>{cs}{g.sgstAmount.toFixed(2)}</span>
                        </div>
                      </>
                    );
                  })()}
                  <div className="flex justify-between font-bold border-t pt-1">
                    <span>Grand Total</span>
                    <span>{cs}{totalAmount.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: Catalog Items */}
          <div className="border rounded-lg overflow-hidden flex flex-col">
            <div className="p-3 border-b bg-muted/30 space-y-2">
              <Input
                placeholder="Search catalog items..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <ScrollArea className="w-full">
                <div className="flex gap-1 pb-1">
                  <Badge
                    variant={selectedCategory === "all" ? "default" : "outline"}
                    className="cursor-pointer whitespace-nowrap"
                    onClick={() => setSelectedCategory("all")}
                  >
                    All
                  </Badge>
                  {categories.map((cat) => (
                    <Badge
                      key={cat.id}
                      variant={selectedCategory === cat.id ? "default" : "outline"}
                      className="cursor-pointer whitespace-nowrap"
                      onClick={() => setSelectedCategory(cat.id)}
                    >
                      {cat.name}
                    </Badge>
                  ))}
                </div>
              </ScrollArea>
            </div>

            <ScrollArea className="flex-1 p-3">
              <div className="grid grid-cols-2 gap-2">
                {filteredItems.map((item) => {
                  const inCart = orderItems.find((i) => i.catalogItemId === item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => addItem(item)}
                      className="text-left p-2 rounded-lg border bg-card hover:border-primary/50 transition-colors relative"
                    >
                      <div className="font-medium text-sm truncate">{item.name}</div>
                      <div className="text-primary font-bold text-sm">{cs}{item.price.toFixed(2)}</div>
                      {inCart && (
                        <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                          {inCart.quantity}
                        </Badge>
                      )}
                    </button>
                  );
                })}
                {filteredItems.length === 0 && (
                  <div className="col-span-2 text-center text-muted-foreground py-8">
                    No items found
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>

        <DialogFooter className="border-t pt-4 mt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading || orderItems.length === 0}>
            {isLoading ? "Creating..." : `Create Order (${cs}${totalAmount})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

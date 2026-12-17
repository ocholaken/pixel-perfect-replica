import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, Bell, CheckCircle2, Download, LayoutDashboard, Mail, Menu, MessageSquare, PackageCheck, ShoppingBag, Trash2, Users, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { isAdmin } from "../lib/admin";
import { formatStoredOrderItemName } from "../lib/store";
import { formatOrderSize } from "../lib/cake-weights";
import { CAKES } from "../data/cakes";

export const Route = createFileRoute("/admin")({ component: Admin });

      type Order = { id:string; reference?:string; user_id?:string|null; user_email?:string|null; cake_name?:string|null; cake_type?:string|null; quantity?:number|null; price?:number|null; total?:number|null; total_price?:number|null; subtotal?:number|null; payment_status?:string|null; status:string; delivery_date?:string|null; order_date?:string|null; delivery_address?:string|null; delivery_location?:string|null; phone?:string|null; customer_id?:string|null; created_at:string; items?:Array<{name:string;quantity:number;slug?:string;display_name?:string;topper_name?:string;size?:string;weight_kg?:number|null}>; customers?:{full_name:string;email?:string}|null };
      type Contact = { id:string; name:string; email:string; message:string; type:string; created_at:string; read:boolean };
      type Tab = "Dashboard"|"Orders"|"Messages"|"Reports"|"Users"|"Analytics"|"Size Pricing";

      function Admin() {
        const navigate = useNavigate();
        const { user, loading: authLoading } = useAuth();
        const [orders, setOrders] = useState<any[]>([]);
        const [contacts, setContacts] = useState<any[]>([]);
        const [profiles, setProfiles] = useState<Array<{id:string;email:string|null;full_name:string|null;role:string|null;created_at?:string|null}>>([]);
        const [loading, setLoading] = useState(true);
        const [error, setError] = useState("");
        const [reloadKey, setReloadKey] = useState(0);
        const [tab, setTab] = useState<Tab>("Dashboard");
        const [sidebar, setSidebar] = useState(false);
        const [search, setSearch] = useState("");
        const [statusFilter, setStatusFilter] = useState("all");
        const [adminEmail, setAdminEmail] = useState("");
        const [dateRange, setDateRange] = useState("month");
        const [expandedMessage, setExpandedMessage] = useState<string | null>(null);

        useEffect(() => {
          console.log("Admin check - user:", user?.email, "isAdmin:", isAdmin(user?.email));
          if (!authLoading && (!user || !isAdmin(user.email))) navigate({ to: "/account" });
        }, [authLoading, navigate, user?.email]);

        useEffect(() => {
          const load = async () => {
            if (!user) return;
            console.log("[Admin] Authenticated user email:", user.email?.toLowerCase().trim());
            setAdminEmail(user.email ?? "");
            const [orderResult, messageResult, profileResult] = await Promise.all([
              supabase.from("orders").select("*").order("created_at",{ascending:false}),
              supabase.from("messages").select("*").order("created_at",{ascending:false}),
              supabase.from("profiles").select("id,email,full_name,role,created_at").order("created_at",{ascending:false}),
            ]);
            setOrders((orderResult.data ?? []) as Order[]);
            setContacts(((Array.isArray(messageResult.data) ? messageResult.data : []) as any[]).map((message) => ({
              id: message.id,
              name: message.name ?? "SweetSerenity guest",
              email: message.email ?? "No email",
              message: message.message ?? "",
              type: "contact",
              created_at: message.created_at ?? new Date().toISOString(),
              read: message.status === "read",
            })));
            setProfiles((profileResult.data ?? []) as Array<{id:string;email:string|null;full_name:string|null;role:string|null;created_at?:string|null}>);
            if (orderResult.error) console.log("Orders error:", orderResult.error.message);
            if (messageResult.error) console.log("Messages error:", messageResult.error.message);
            setError(orderResult.error?.message || messageResult.error?.message || profileResult.error?.message || "");
            setLoading(false);
          };
          if (authLoading) return;
          if (!user) return;
          if (!isAdmin(user.email)) return;
          void load().catch((caught: unknown) => {
            console.error("Admin dashboard load failed:", caught);
            setOrders([]); setContacts([]); setProfiles([]);
            setError(caught instanceof Error ? caught.message : "The admin dashboard could not be loaded.");
            setLoading(false);
          });
        }, [authLoading, navigate, reloadKey, user?.email]);

        useEffect(() => {
          if (authLoading || !user || !isAdmin(user.email)) return;

          const channel = supabase
            .channel("admin-live-dashboard")
            .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => setReloadKey((value) => value + 1))
            .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => setReloadKey((value) => value + 1))
            .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => setReloadKey((value) => value + 1))
            .subscribe();

          return () => {
            void supabase.removeChannel(channel);
          };
        }, [authLoading, user?.email, user?.id]);

        const currency = (value:number) => `KES ${Number(value || 0).toLocaleString()}`;
        const orderName = (order:Order) => order.items?.map(formatStoredOrderItemName).find(Boolean) || order.cake_name || "SweetSerenity Cake";
        const orderType = (order:Order) => {
          const item = order.items?.[0];
          const size = item?.size ? `Size: ${formatOrderSize(item.size, item.weight_kg)}` : "";
          return [order.cake_type, size].filter(Boolean).join(" · ") || item && formatStoredOrderItemName(item) || "Celebration Cake";
        };
        const orderEmail = (order:Order) => order.user_email || order.customers?.email || "";
        const orderTotal = (order:Order) => Number(order.total_price ?? order.total ?? order.subtotal ?? Number(order.price || 0) * Number(order.quantity || 1));
        const orderDateValue = (order:Order) => order.delivery_date || order.order_date || "";
        const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
        const monthOrders = orders.filter(order =>
          new Date(order.created_at) >= monthStart &&
          String(order.payment_status ?? "").toLowerCase() === "paid"
        );
        const monthRevenue = monthOrders.reduce((sum, order) => sum + orderTotal(order), 0);
        const unread = contacts.filter(contact => !contact.read).length;

        const last7Days = useMemo(() => Array.from({length:7},(_,index) => {
          const date = new Date(); date.setHours(0,0,0,0); date.setDate(date.getDate()-(6-index));
          const label = date.toLocaleDateString("en",{weekday:"short"});
          return { day:label, orders:orders.filter(order => new Date(order.created_at).toDateString() === date.toDateString()).length };
        }),[orders]);
        const cakeBreakdown = useMemo(() => {
          const counts = new Map<string,number>();
          orders.forEach(order => { const type=orderType(order).trim() || "Celebration"; counts.set(type,(counts.get(type)||0)+(Number(order.quantity)||1)); });
          return [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([name,value])=>({name,value}));
        },[orders]);
        const filteredOrders = orders.filter(order => {
          const haystack = [
            String(orderEmail(order) ?? ""),
            String(orderName(order) ?? ""),
            String(orderType(order) ?? ""),
            String(order.reference ?? ""),
          ].join(" ").toLowerCase();
          const query = String(search ?? "").trim().toLowerCase();
          return haystack.includes(query) && (statusFilter==="all" || order.status===statusFilter);
        }).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));

        if (authLoading || (!user && loading)) {
          return <main className="min-h-screen bg-[#FFF8F0] grid place-items-center text-[#756858]"><div className="text-center"><div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#C9A86A] border-t-transparent"/><p className="mt-4">Preparing your sweetserenity...</p></div></main>;
        }
        if (!user) return <div className="min-h-screen bg-[#FFF8F0] grid place-items-center">Please login</div>;
        if (error && loading === false) {
          return <main className="min-h-screen bg-[#FFF8F0] grid place-items-center px-5"><div className="max-w-lg rounded-[24px] border border-red-200 bg-white p-8 text-center shadow-lg"><h1 className="font-serif text-2xl text-[#2B2118]">The dashboard could not be loaded</h1><p className="mt-3 break-words text-sm text-red-700">{error}</p><button onClick={() => { setError(""); setLoading(true); setReloadKey((value) => value + 1); }} className="mt-6 rounded-full bg-[#2B2118] px-6 py-3 text-sm font-bold text-white">Try Again</button></div></main>;
        }

        const updateStatus = async (id:string,status:string) => {
          const previous=orders;
          setOrders(current=>current.map(order=>order.id===id?{...order,status}:order));
          const {error:updateError}=await supabase.from("orders").update({status}).eq("id",id);
          if(updateError){setOrders(previous);toast.error("The order could not be updated. Please try again.");console.error(updateError);return;}
          toast.success(status==="confirmed" ? "Order confirmed" : "Order rejected");
        };
        const deleteOrder = async (id:string) => {
          if (!window.confirm("Permanently delete this order? This action cannot be undone.")) return;
          const {error:deleteError}=await supabase.from("orders").delete().eq("id",id);
          if(deleteError){toast.error("The order could not be deleted. Please try again.");console.error(deleteError);return;}
          setOrders(current=>current.filter(order=>order.id!==id));
          toast.success("Order permanently deleted");
        };
        const setContactRead = async (id:string,read:boolean) => {
          setContacts(current=>current.map(contact=>contact.id===id?{...contact,read}:contact));
          const {error:updateError}=await supabase.from("messages").update({status: read ? "read" : "unread"}).eq("id",id);
          if(updateError){toast.error("Message status could not be updated.");}
        };
        const deleteContact = async (id:string) => {
          const {error:deleteError}=await supabase.from("messages").delete().eq("id",id);
          if(deleteError){toast.error("Message could not be deleted.");return;}
          setContacts(current=>current.filter(contact=>contact.id!==id));toast.success("Message removed");
        };
        const downloadCSV = () => {
          let from=new Date(new Date().getFullYear(),new Date().getMonth(),1); let to=new Date();
          if(dateRange==="last"){from=new Date(new Date().getFullYear(),new Date().getMonth()-1,1);to=new Date(new Date().getFullYear(),new Date().getMonth(),0);}
          const rows=orders.filter(order=>{const date=new Date(order.created_at);return date>=from&&date<=to;});
          const csv=[["OrderID","Client","Cake","Type","Qty","Total","Status","Date"],...rows.map(order=>[order.reference||order.id,orderEmail(order),orderName(order),orderType(order),order.quantity||1,orderTotal(order),order.status,new Date(order.created_at).toISOString().slice(0,10)])].map(row=>row.map(value=>`"${String(value??"").replace(/"/g,'""')}"`).join(",")).join("\n");
          const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const link=document.createElement("a");link.href=url;link.download=`gracies-report-${from.toISOString().slice(0,7)}.csv`;link.click();URL.revokeObjectURL(url);toast.success("SweetSerenity report downloaded");
        };

        const nav=[{name:"Dashboard" as Tab,icon:LayoutDashboard},{name:"Orders" as Tab,icon:ShoppingBag},{name:"Messages" as Tab,icon:MessageSquare},{name:"Reports" as Tab,icon:Download},{name:"Users" as Tab,icon:Users},{name:"Analytics" as Tab,icon:BarChart3},{name:"Size Pricing" as Tab,icon:ShoppingBag}];
        const StatusBadge=({status}:{status:string})=>{const style=status==="confirmed"?"bg-[#c9a86a]/15 text-[#7c5c25]":status==="rejected"?"bg-red-50 text-red-600":"bg-[#fefaf3] text-[#7c5c25]";return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${style}`}><i className={`h-1.5 w-1.5 rounded-full ${status==="confirmed"?"bg-green-600":status==="rejected"?"bg-red-500":"bg-[#c9a86a]"}`}/>{status}</span>};
        const KPI=({label,value,detail,icon:Icon}:{label:string,value:string,detail:string,icon:any})=><div className="rounded-[20px] border border-[#e8d5b5] bg-white p-5 shadow-[0_20px_60px_rgba(201,168,106,.12)]"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-black/60">{label}</p><p className="mt-3 font-serif text-3xl text-black">{value}</p><p className="mt-2 text-xs text-black/50">{detail}</p></div><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#fefaf3] text-[#c9a86a]"><Icon size={20}/></span></div></div>;

        const OrdersView = () => (
          <div className="rounded-[24px] border border-[#e8d5b5] bg-white p-4 shadow-[0_20px_60px_rgba(201,168,106,.12)] sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-serif text-2xl text-black">Order SweetSerenity</p>
                <p className="mt-1 text-sm text-black/50">{filteredOrders.length} creations</p>
              </div>
              <div className="flex gap-2">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="min-w-0 flex-1 rounded-full border border-[#e8d5b5] bg-[#fefaf3] px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#c9a86a]/30 sm:w-52"
                  placeholder="Search orders"
                />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-full border border-[#e8d5b5] bg-white px-3 py-2 text-sm"
                >
                  <option value="all">All</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>
            {loading ? (
              <div className="mt-6 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 animate-pulse rounded-2xl bg-[#fefaf3]" />
                ))}
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="py-16 text-center">
                <PackageCheck className="mx-auto text-[#c9a86a]" size={38} />
                <p className="mt-3 font-serif text-xl">No orders yet - SweetSerenity awaits</p>
              </div>
            ) : (
              <>
                <div className="mt-6 hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#e8d5b5] text-xs uppercase tracking-widest text-black/50">
                        <th className="px-3 py-4">Client</th>
                        <th className="px-3 py-4">Cake</th>
                        <th className="px-3 py-4">Qty</th>
                        <th className="px-3 py-4">Total</th>
                        <th className="px-3 py-4">Delivery</th>
                        <th className="px-3 py-4">Status</th>
                        <th className="px-3 py-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((order) => (
                        <tr key={order.id} className="border-b border-[#e8d5b5]/70">
                          <td className="px-3 py-4">{orderEmail(order) || "Guest"}</td>
                          <td className="px-3 py-4">
                            <strong>{orderName(order)}</strong>
                            <div className="text-xs text-black/50">{orderType(order)}</div>
                          </td>
                          <td className="px-3 py-4">{order.quantity || 1}</td>
                          <td className="px-3 py-4 font-semibold">{currency(orderTotal(order))}</td>
                          <td className="px-3 py-4">{orderDateValue(order) || "—"}</td>
                          <td className="px-3 py-4">
                            <StatusBadge status={order.status} />
                          </td>
                          <td className="px-3 py-4">
                            <div className="flex gap-2">
                              <button
                                onClick={() => updateStatus(order.id, "confirmed")}
                                aria-label="Confirm order"
                                className="rounded-full bg-green-600 px-3 py-2 text-xs font-semibold text-white"
                              >
                                <CheckCircle2 size={14} />
                              </button>
                              <button
                                onClick={() => updateStatus(order.id, "rejected")}
                                aria-label="Reject order"
                                className="rounded-full bg-red-500 px-3 py-2 text-xs font-semibold text-white"
                              >
                                <XCircle size={14} />
                              </button>
                              <button
                                onClick={() => void deleteOrder(order.id)}
                                aria-label="Delete order"
                                title="Delete order"
                                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-100"
                              >
                                <Trash2 size={14} />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-6 grid gap-3 md:hidden">
                  {filteredOrders.map((order) => (
                    <article
                      key={order.id}
                      className="rounded-[18px] border border-[#e8d5b5] bg-[#fefaf3] p-4"
                    >
                      <div className="flex justify-between gap-3">
                        <div>
                          <strong>{orderName(order)}</strong>
                          <p className="break-all text-xs text-black/50">{orderEmail(order)}</p>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                        <span>Qty: {order.quantity || 1}</span>
                        <strong>{currency(orderTotal(order))}</strong>
                        <span className="col-span-2 text-black/50">
                          Delivery: {orderDateValue(order) || "—"}
                        </span>
                      </div>
                      <div className="mt-4 flex gap-2">
                        <button
                          onClick={() => updateStatus(order.id, "confirmed")}
                          className="flex-1 rounded-full bg-green-600 px-3 py-2.5 text-xs font-semibold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => updateStatus(order.id, "rejected")}
                          className="flex-1 rounded-full bg-red-500 px-3 py-2.5 text-xs font-semibold text-white"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => void deleteOrder(order.id)}
                          aria-label="Delete order"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-100"
                        >
                          <Trash2 size={14} />
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>
        );

        const MessagesView=()=> <div className="rounded-[24px] border border-[#e8d5b5] bg-white p-4 shadow-[0_20px_60px_rgba(201,168,106,.12)] sm:p-6"><div className="flex items-center justify-between"><div><p className="font-serif text-2xl">SweetSerenity Messages</p><p className="text-sm text-black/50">{unread} unread</p></div><Bell className={unread?"text-[#c9a86a]":"text-black/30"} size={22}/></div>{contacts.length===0?<p className="py-16 text-center text-black/50">No messages yet - your guests will appear here.</p>:<div className="mt-6 space-y-3">{contacts.map(contact=><article key={contact.id} className={`min-w-0 rounded-[18px] border p-4 ${contact.read?"border-[#e8d5b5]":"border-[#c9a86a] bg-[#fefaf3]"}`}><div className="flex flex-col gap-3 sm:flex-row sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong>{contact.name}</strong><span className={`text-xs ${contact.read?"text-black/40":"text-[#c9a86a]"}`}>{contact.read?"Read":"Unread"}</span></div><p className="break-all text-sm text-black/50">{contact.email}</p></div><div className="flex shrink-0 gap-2"><button onClick={()=>setContactRead(contact.id,!contact.read)} className="rounded-full border border-[#e8d5b5] px-3 py-2 text-xs">{contact.read?"Mark unread":"Mark read"}</button><button onClick={()=>deleteContact(contact.id)} aria-label="Delete message" className="grid h-9 w-9 place-items-center rounded-full bg-red-50 text-red-500"><Trash2 size={16}/></button></div></div><button className="mt-3 max-w-full text-left text-sm leading-6 break-words" onClick={()=>setExpandedMessage(expandedMessage===contact.id?null:contact.id)}>{expandedMessage===contact.id?contact.message:contact.message.length>120?`${contact.message.slice(0,120)}…`:`${contact.message}`}</button><p className="mt-2 text-xs text-black/40">{new Date(contact.created_at).toLocaleString()}</p></article>)}</div>}</div>;
        return <div className="min-h-screen bg-[#fefaf3] text-black">
          {sidebar&&<button aria-label="Close menu" className="fixed inset-0 z-40 bg-black/20 lg:hidden" onClick={()=>setSidebar(false)}/>}
          <aside className={`fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col border-r border-[#e8d5b5] bg-white p-5 transition-transform lg:translate-x-0 ${sidebar?"translate-x-0":"-translate-x-full"}`}><div className="flex items-center justify-between"><div><img src="/images/cakes/Logo.jpeg" alt="Sweet Serenity" className="max-h-16 w-auto object-contain" /><p className="text-[10px] tracking-[.35em] text-[#c9a86a]">sweetserenity</p></div><button className="lg:hidden" onClick={()=>setSidebar(false)}><X size={20}/></button></div><nav className="mt-10 space-y-2">{nav.map(item=><button key={item.name} onClick={()=>{setTab(item.name);setSidebar(false);}} className={`flex w-full items-center gap-3 rounded-full px-4 py-3 text-sm font-semibold transition-colors ${tab===item.name?"bg-[#c9a86a] text-white":"text-black/60 hover:bg-[#fefaf3]"}`}><item.icon size={18}/>{item.name}{item.name==="Messages"&&unread>0&&<span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] text-[#c9a86a]">{unread}</span>}</button>)}</nav><p className="mt-auto text-center text-xs text-black/35">SweetSerenity Command</p></aside>
          <div className="min-w-0 lg:pl-[250px]"><header className="sticky top-0 z-30 flex min-h-[88px] items-center justify-between gap-3 border-b border-[#e8d5b5] bg-[#fefaf3]/95 px-4 backdrop-blur md:px-8"><div className="flex min-w-0 items-center gap-3"><button className="shrink-0 lg:hidden" onClick={()=>setSidebar(true)} aria-label="Open menu"><Menu/></button><div className="min-w-0"><h1 className="font-serif text-xl sm:text-3xl">SweetSerenity Command</h1><p className="truncate text-xs text-black/45">{new Date().toLocaleDateString("en",{weekday:"long",month:"long",day:"numeric"})}</p></div></div><div className="flex shrink-0 items-center gap-2"><span className="hidden max-w-[180px] truncate text-xs text-black/60 sm:block">{adminEmail}</span><button onClick={downloadCSV} className="hidden rounded-full bg-[#c9a86a] px-4 py-2.5 text-xs font-semibold text-white sm:block"><Download className="inline mr-2" size={15}/>Download Report</button></div></header>
          <main className="min-w-0 space-y-6 p-4 md:p-8">
            {error&&<div className="break-words rounded-[18px] border border-[#e8d5b5] bg-white p-4 text-sm text-black">{error}</div>}
            {(tab==="Dashboard"||tab==="Analytics")&&<>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"><KPI label="Revenue" value={currency(monthRevenue)} detail="Paid this month" icon={Download}/><KPI label="Orders" value={String(orders.length)} detail={`${orders.filter(o=>["pending","confirmed"].includes(o.status)).length} active orders`} icon={ShoppingBag}/><KPI label="Clients" value={String(new Set([...profiles.map(p=>p.email).filter(Boolean),...orders.map(orderEmail).filter(Boolean)]).size)} detail="Unique sweetserenity clients" icon={Users}/><KPI label="Messages" value={String(unread)} detail={`${contacts.length} total messages`} icon={Mail}/></div>
              <div className="grid gap-6 xl:grid-cols-2"><section className="min-w-0 rounded-[24px] border border-[#e8d5b5] bg-white p-5 shadow-[0_20px_60px_rgba(201,168,106,.12)]"><div className="flex justify-between"><div><p className="font-serif text-xl">Orders this week</p><p className="text-sm text-black/40">Last 7 days</p></div><span className="h-fit rounded-full bg-[#fefaf3] px-3 py-1 text-xs text-[#c9a86a]"><i className="mr-2 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#c9a86a]"/>Live updates</span></div><div className="mt-5 h-[260px]"><ResponsiveContainer width="100%" height="100%"><AreaChart data={last7Days}><defs><linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#c9a86a" stopOpacity={0.35}/><stop offset="95%" stopColor="#fefaf3" stopOpacity={0.1}/></linearGradient></defs><CartesianGrid stroke="#e8d5b5" vertical={false}/><XAxis dataKey="day" axisLine={false} tickLine={false}/><YAxis allowDecimals={false} axisLine={false} tickLine={false}/><Tooltip/><Area type="monotone" dataKey="orders" stroke="#c9a86a" fill="url(#goldArea)" strokeWidth={3}/></AreaChart></ResponsiveContainer></div></section><section className="min-w-0 rounded-[24px] border border-[#e8d5b5] bg-white p-5 shadow-[0_20px_60px_rgba(201,168,106,.12)]"><p className="font-serif text-xl">Most requested cakes</p><div className="mt-5 h-[260px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={cakeBreakdown} layout="vertical"><CartesianGrid stroke="#e8d5b5" horizontal={false}/><XAxis type="number" axisLine={false} tickLine={false}/><YAxis type="category" dataKey="name" width={95} axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="value" fill="#c9a86a" radius={[0,8,8,0]}/></BarChart></ResponsiveContainer></div></section></div>
            </>}
            {(tab==="Dashboard"||tab==="Orders")&&<OrdersView/>}
            {tab==="Messages"&&<MessagesView/>}
            {tab==="Users"&&<section className="rounded-[24px] border border-[#e8d5b5] bg-white p-5 shadow-[0_20px_60px_rgba(201,168,106,.12)] sm:p-6"><p className="font-serif text-2xl">SweetSerenity Guests</p><p className="text-sm text-black/50">{profiles.length} registered profiles</p><div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{profiles.map(profile=><div key={profile.id} className="min-w-0 rounded-[18px] border border-[#e8d5b5] bg-[#fefaf3] p-4"><strong className="break-words">{profile.full_name||"Sweet Serenity guest"}</strong><p className="break-all text-sm text-black/50">{profile.email||"—"}</p><span className="mt-3 inline-block rounded-full bg-white px-3 py-1 text-xs text-[#c9a86a]">{profile.role||"client"}</span></div>)}</div></section>}
            {tab==="Reports"&&<section className="rounded-[24px] border border-[#e8d5b5] bg-white p-5 shadow-[0_20px_60px_rgba(201,168,106,.12)] sm:p-6"><p className="font-serif text-2xl">SweetSerenity Reports</p><div className="mt-5 flex flex-wrap gap-2"><select value={dateRange} onChange={e=>setDateRange(e.target.value)} className="rounded-full border border-[#e8d5b5] px-4 py-2.5"><option value="month">This Month</option><option value="last">Last Month</option></select><button onClick={downloadCSV} className="rounded-full bg-[#c9a86a] px-5 py-2.5 text-sm font-semibold text-white">Download CSV</button></div></section>}
            {tab==="Analytics"&&<OrdersView/>}
            {tab==="Size Pricing"&&<CakeSizePricingView/>}
          </main></div>
        </div>;
}

type PricingProduct = { id: string; name: string; slug: string; price: number };
type ProductRow = { id: string; name: string; slug?: string | null; price: number };
type PricingSize = { id: string; name: string };
type SizePricingRow = { id: string; product_id: string; size_id: string; price: number };

function getCatalogSlug(name: string) {
  const catalogSlug = CAKES.find(
    (cake) => cake.name.trim().toLowerCase() === name.trim().toLowerCase(),
  )?.slug;
  return (
    catalogSlug ??
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
  );
}

function CakeSizePricingView() {
  const [products, setProducts] = useState<PricingProduct[]>([]);
  const [sizes, setSizes] = useState<PricingSize[]>([]);
  const [prices, setPrices] = useState<Record<string, Record<string, string>>>({});
  const [loadingPrices, setLoadingPrices] = useState(true);
  const [savingProductId, setSavingProductId] = useState("");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    const loadPrices = async () => {
      const [productsResult, sizesResult, pricingResult] = await Promise.all([
        supabase.from("products").select("id,name,slug,price"),
        supabase.from("sizes").select("id,name"),
        supabase.from("size_pricing").select("id,product_id,size_id,price"),
      ]);
      if (!active) return;
      if (sizesResult.error) throw new Error(sizesResult.error.message);
      if (pricingResult.error) throw new Error(pricingResult.error.message);

      let productRows: ProductRow[];
      if (productsResult.error) {
        const missingSlug =
          /\bslug\b/i.test(productsResult.error.message) &&
          /(does not exist|not found|schema cache)/i.test(productsResult.error.message);
        if (!missingSlug) throw new Error(productsResult.error.message);

        const fallbackResult = await supabase.from("products").select("id,name,price");
        if (fallbackResult.error) throw new Error(fallbackResult.error.message);
        productRows = ((fallbackResult.data ?? []) as Omit<ProductRow, "slug">[]).map(
          (product) => ({ ...product, slug: null }),
        );
      } else {
        productRows = (productsResult.data ?? []) as ProductRow[];
      }

      if (!active) return;
      const loadedProducts = productRows.map((product) => ({
        id: product.id,
        name: product.name,
        slug: product.slug?.trim() || getCatalogSlug(product.name),
        price: product.price,
      }));
      const loadedSizes = (sizesResult.data ?? []) as PricingSize[];
      const loadedPrices: Record<string, Record<string, string>> = {};
      for (const row of (pricingResult.data ?? []) as SizePricingRow[]) {
        loadedPrices[row.product_id] ??= {};
        loadedPrices[row.product_id][row.size_id] = String(row.price);
      }

      setProducts(loadedProducts);
      setSizes(loadedSizes);
      setPrices(loadedPrices);
      setLoadingPrices(false);
    };

    void loadPrices().catch((loadError: unknown) => {
      if (!active) return;
      console.error("[Admin] Cake size pricing load failed.", loadError);
      setLoadError(
        loadError instanceof Error ? loadError.message : "Cake size pricing could not be loaded.",
      );
      setLoadingPrices(false);
    });
    return () => { active = false; };
  }, []);

  const savePrices = async (product: PricingProduct) => {
    const invalidPrice = sizes.some((size) => {
      const value = prices[product.id]?.[size.id]?.trim() ?? "";
      return value !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0);
    });
    if (invalidPrice) {
      toast.error("Enter a valid price of zero or more.");
      return;
    }

    setSavingProductId(product.id);
    const pricesToUpsert: Array<{ product_id: string; size_id: string; price: number }> = [];
    const sizeIdsToDelete: string[] = [];
    for (const size of sizes) {
      const value = prices[product.id]?.[size.id]?.trim() ?? "";
      if (value === "") {
        sizeIdsToDelete.push(size.id);
        continue;
      }

      pricesToUpsert.push({
        product_id: product.id,
        size_id: size.id,
        price: Number(value),
      });
    }

    if (pricesToUpsert.length > 0) {
      const { error } = await supabase
        .from("size_pricing")
        .upsert(pricesToUpsert, { onConflict: "product_id,size_id" });
      if (error) {
        console.error("[Admin] Cake size pricing save failed.", error);
        toast.error(`Could not save size prices for ${product.name}. Please try again.`);
        setSavingProductId("");
        return;
      }
    }

    if (sizeIdsToDelete.length > 0) {
      const { error } = await supabase
        .from("size_pricing")
        .delete()
        .eq("product_id", product.id)
        .in("size_id", sizeIdsToDelete);
      if (error) {
        console.error("[Admin] Blank cake size prices could not be removed.", error);
        toast.error(`Prices for ${product.name} were saved, but blank prices could not be removed.`);
        setSavingProductId("");
        return;
      }
    }

    toast.success(`${product.name} size prices saved.`);
    setSavingProductId("");
  };

  if (loadingPrices) return <p className="rounded-[24px] border border-[#e8d5b5] bg-white p-6 text-sm text-black/50">Loading cake size prices...</p>;
  if (loadError) return <p className="rounded-[24px] border border-red-200 bg-white p-6 text-sm text-red-700">{loadError}</p>;

  return (
    <section className="rounded-[24px] border border-[#e8d5b5] bg-white p-4 shadow-[0_20px_60px_rgba(201,168,106,.12)] sm:p-6">
      <h2 className="font-serif text-2xl">Cake Size Pricing</h2>
      <p className="mt-1 text-sm text-black/50">Set a price for each product and size. Leave a price blank to remove it.</p>
      <div className="mt-6 grid gap-4">
        {products.map((product) => (
          <article key={product.id} className="rounded-[18px] border border-[#e8d5b5] bg-[#fefaf3] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-semibold">{product.name}</h3>
                <p className="text-xs text-black/50">Slug: {product.slug}</p>
                <p className="text-xs text-black/50">Base price: KSh {product.price.toLocaleString("en-KE")}</p>
              </div>
              <button
                type="button"
                disabled={savingProductId === product.id}
                onClick={() => void savePrices(product)}
                className="rounded-full bg-[#c9a86a] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {savingProductId === product.id ? "Saving..." : "Save prices"}
              </button>
            </div>
            <div className="mt-4 overflow-x-auto rounded-xl border border-[#e8d5b5] bg-white">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-[#f7f1e8] text-xs uppercase tracking-wide text-black/60">
                  <tr>
                    <th className="px-3 py-3">Product</th>
                    <th className="px-3 py-3">Slug</th>
                    <th className="px-3 py-3">Size</th>
                    <th className="px-3 py-3">Price (KES)</th>
                  </tr>
                </thead>
                <tbody>
                  {sizes.map((size) => (
                    <tr key={size.id} className="border-t border-[#e8d5b5]">
                      <td className="px-3 py-3">{product.name}</td>
                      <td className="px-3 py-3 text-xs text-black/60">{product.slug}</td>
                      <td className="px-3 py-3">{size.name}</td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={prices[product.id]?.[size.id] ?? ""}
                          onChange={(event) =>
                            setPrices((current) => ({
                              ...current,
                              [product.id]: {
                                ...current[product.id],
                                [size.id]: event.target.value,
                              },
                            }))
                          }
                          className="w-full rounded-lg border border-[#e8d5b5] bg-white px-3 py-2 text-sm"
                          placeholder="Enter price"
                          aria-label={`${product.name} ${size.name} price`}
                        />
                      </td>
                    </tr>
                  ))}
                  {sizes.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-sm text-black/50">
                        No sizes found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>
        ))}
        {products.length === 0 && (
          <p className="rounded-xl border border-[#e8d5b5] bg-[#fefaf3] p-6 text-center text-sm text-black/50">
            No products found.
          </p>
        )}
      </div>
    </section>
  );
}

import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Check,
  Search,
  X,
  RefreshCw,
  AlertCircle,
  Truck,
  Factory,
  Cog,
  Loader2
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ModuleHeader } from '../common/ModuleHeader';
import { CustomSelect } from '../common/CustomSelect';
import { Pagination } from '../common/Pagination';

export const SalesAnalyticsModule: React.FC = () => {
  const {
    salesOrders,
    historicalSales,
    invoices,
    customers,
    products,
    vehicles,
    productionBatches,
    setIsQuickAddOpen,
    setQuickAddType,
    setActiveModule,
    refreshAllData,
    isSyncing,
    showToast,
    createDispatchChallan,
    createProductionOrderFromSO
  } = useERP();

  const navigate = useNavigate();

  // Filters & pagination
  const [orderSearch, setOrderSearch] = useState('');
  const [orderBranchFilter, setOrderBranchFilter] = useState<string>('All');
  const [orderMonthFilter, setOrderMonthFilter] = useState<string>('All');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [orderSortBy, setOrderSortBy] = useState<string>('date-desc');
  const [orderPage, setOrderPage] = useState<number>(1);
  const [orderPageSize, setOrderPageSize] = useState<number>(25);

  // Dispatch modal state
  const [dispatchingOrder, setDispatchingOrder] = useState<(typeof salesOrders)[0] | null>(null);
  const [dispatchQuantityInput, setDispatchQuantityInput] = useState<string>('');
  const [dispatchError, setDispatchError] = useState<string>('');
  const [isSubmittingDispatch, setIsSubmittingDispatch] = useState<boolean>(false);
  const [sendingProductionOrderId, setSendingProductionOrderId] = useState<string | null>(null);

  const handleOpenDispatchModal = (so: (typeof salesOrders)[0]) => {
    setDispatchingOrder(so);
    const total = Number(so.quantityMT) || 0;
    const dispatched = Number(so.dispatchedQuantityMT) || 0;
    const remaining = so.remainingQuantityMT !== undefined ? Number(so.remainingQuantityMT) : Math.max(0, total - dispatched);
    const targetProd = products.find(p => p.id === so.productId || p.productName?.toLowerCase().trim() === (so.productName || '').toLowerCase().trim());
    const physicalStock = targetProd ? Number(targetProd.currentStockMT) : 0;
    const defaultQty = Math.min(remaining, physicalStock);
    setDispatchQuantityInput(String(defaultQty > 0 ? defaultQty : ''));
    setDispatchError('');
  };

  const handleConfirmDispatch = () => {
    if (!dispatchingOrder) return;
    const qty = Number(dispatchQuantityInput);
    if (!qty || qty <= 0) {
      setDispatchError('Please enter a valid dispatch quantity in MT.');
      return;
    }

    const total = Number(dispatchingOrder.quantityMT) || 0;
    const alreadyDispatched = Number(dispatchingOrder.dispatchedQuantityMT) || 0;
    const remaining = dispatchingOrder.remainingQuantityMT !== undefined ? Number(dispatchingOrder.remainingQuantityMT) : Math.max(0, total - alreadyDispatched);

    const targetProd = products.find(p => p.id === dispatchingOrder.productId || p.productName?.toLowerCase().trim() === (dispatchingOrder.productName || '').toLowerCase().trim());
    const physicalStock = targetProd ? Number(targetProd.currentStockMT) : 0;

    if (qty > remaining) {
      setDispatchError(`Quantity cannot exceed remaining order quantity (${remaining} MT).`);
      return;
    }

    if (qty > physicalStock) {
      setDispatchError(`Quantity exceeds available warehouse stock (${physicalStock.toFixed(1)} MT).`);
      return;
    }

    setIsSubmittingDispatch(true);
    try {
      const selectedVeh = vehicles[0];
      const batch = productionBatches.find(b => b.productName === dispatchingOrder.productName);

      createDispatchChallan({
        salesOrderId: dispatchingOrder.id,
        orderNumber: dispatchingOrder.orderNumber,
        customerId: dispatchingOrder.customerId,
        customerName: dispatchingOrder.customerName,
        productName: dispatchingOrder.productName,
        batchNumber: batch?.batchNumber || `BNT-2609-${Math.floor(100 + Math.random() * 900)}`,
        quantityMT: qty,
        bagsCount: dispatchingOrder.packagingUnits
          ? Math.ceil((qty / (dispatchingOrder.quantityMT || 1)) * dispatchingOrder.packagingUnits)
          : (dispatchingOrder.packSizeKg ? Math.ceil((qty * 1000) / dispatchingOrder.packSizeKg) : Math.round(qty * 20)),
        vehicleNumber: selectedVeh?.vehicleNumber || 'GJ-12-BV-9908',
        driverName: selectedVeh?.driverName || 'Ramesh Rabari',
        driverMobile: selectedVeh?.driverPhone || '+91 98250 12345',
        transporterName: selectedVeh?.transporterName || 'Gujarat Freight Logistics',
        dispatchDate: new Date().toISOString().split('T')[0],
        destination: dispatchingOrder.shippingAddress || 'Plant Destination',
        eWayBillNumber: `2410${Math.floor(10000000 + Math.random() * 90000000)}`,
        lrNumber: `LR-2609-${Math.floor(100 + Math.random() * 900)}`,
        freightAmountRs: 12500,
        freightPaidBy: 'Customer',
        remarks: `Dispatch of ${qty} MT against Sales Order ${dispatchingOrder.orderNumber}`
      });

      showToast(`Dispatch challan created for ${qty} MT (Order ${dispatchingOrder.orderNumber})`, 'success');
      setDispatchingOrder(null);
    } catch (err) {
      console.error('Failed to create dispatch:', err);
      setDispatchError('Failed to create dispatch challan. Please try again.');
    } finally {
      setIsSubmittingDispatch(false);
    }
  };

  const handleSendForProduction = async (so: (typeof salesOrders)[0]) => {
    setSendingProductionOrderId(so.id);
    try {
      createProductionOrderFromSO(so.id);
      showToast(`Sales Order ${so.orderNumber} sent for production. Production Order created!`, 'success');
    } catch (err) {
      console.error('Failed to send order for production:', err);
      showToast('Unable to send order for production', 'error');
    } finally {
      setSendingProductionOrderId(null);
    }
  };

  // Combined live + historical sales
  const combinedSalesOrders = useMemo(() => {
    const liveRows = salesOrders.map(so => ({
      kind: 'live' as const,
      id: so.id,
      orderNumber: so.orderNumber,
      branch: 'Live Order',
      customerName: so.customerName,
      productName: so.productName,
      orderDate: so.orderDate || so.deliveryDate || '',
      totalAmount: Math.round((Number(so.totalAmount) || 0) * 100) / 100,
      status: so.status,
      liveOrder: so,
      historicalSale: null,
    }));

    const histRows = historicalSales.map(h => ({
      kind: 'historical' as const,
      id: h.id,
      orderNumber: h.billNumber,
      branch: h.branch === 'Bhavnagar Sale' ? 'Bhavnagar' : h.branch === 'Palej Sale' ? 'Palej' : (h.branch || 'Historical'),
      customerName: h.customerName,
      productName: h.productName,
      orderDate: h.orderDate || '',
      totalAmount: Math.round((Number(h.totalAmount) || 0) * 100) / 100,
      status: h.status || 'Dispatched',
      liveOrder: null,
      historicalSale: h,
    }));

    return [...liveRows, ...histRows];
  }, [salesOrders, historicalSales]);

  const availableOrderMonths = useMemo(() => {
    const set = new Set<string>();
    combinedSalesOrders.forEach(o => {
      if (o.orderDate && o.orderDate.length >= 7) {
        set.add(o.orderDate.slice(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [combinedSalesOrders]);

  const formatMonthLabel = (ym: string): string => {
    const [y, m] = ym.split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const idx = parseInt(m, 10) - 1;
    return !isNaN(idx) && names[idx] ? `${names[idx]} ${y}` : ym;
  };

  const filteredCombinedOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return combinedSalesOrders
      .filter(o => {
        if (orderBranchFilter !== 'All' && o.branch !== orderBranchFilter) return false;
        if (orderMonthFilter !== 'All' && !(o.orderDate || '').startsWith(orderMonthFilter)) return false;
        if (orderStatusFilter === 'Pending') {
          if (!['Pending', 'Confirmed', 'Production Required', 'Ready', 'Partially Dispatched', 'In Production'].includes(o.status)) {
            return false;
          }
        } else if (orderStatusFilter === 'Completed') {
          if (!['Dispatched', 'Completed'].includes(o.status)) {
            return false;
          }
        }
        if (q) {
          const match =
            (o.orderNumber || '').toLowerCase().includes(q) ||
            (o.customerName || '').toLowerCase().includes(q) ||
            (o.productName || '').toLowerCase().includes(q) ||
            (o.branch || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (orderSortBy === 'amount-desc') return b.totalAmount - a.totalAmount;
        if (orderSortBy === 'amount-asc') return a.totalAmount - b.totalAmount;
        const tA = a.orderDate ? new Date(a.orderDate).getTime() : 0;
        const tB = b.orderDate ? new Date(b.orderDate).getTime() : 0;
        if (orderSortBy === 'date-asc') {
          if (tA !== tB) return tA - tB;
          return a.id.localeCompare(b.id);
        }
        if (tA !== tB) return tB - tA;
        return b.id.localeCompare(a.id);
      });
  }, [combinedSalesOrders, orderSearch, orderBranchFilter, orderMonthFilter, orderStatusFilter, orderSortBy]);

  const totalSalesOrdersVal = useMemo(
    () => Math.round(filteredCombinedOrders.reduce((sum, so) => sum + (so.totalAmount || 0), 0) * 100) / 100,
    [filteredCombinedOrders]
  );

  const totalOrderPages = Math.max(1, Math.ceil(filteredCombinedOrders.length / orderPageSize));
  const safeOrderPage = Math.min(orderPage, totalOrderPages);
  const paginatedCombinedOrders = useMemo(() => {
    const start = (safeOrderPage - 1) * orderPageSize;
    return filteredCombinedOrders.slice(start, start + orderPageSize);
  }, [filteredCombinedOrders, safeOrderPage, orderPageSize]);

  const isOrderFilterActive =
    orderSearch.trim() !== '' ||
    orderBranchFilter !== 'All' ||
    orderMonthFilter !== 'All' ||
    orderStatusFilter !== 'All' ||
    orderSortBy !== 'date-desc';

  const historicalBilledVal = useMemo(
    () => Math.round(historicalSales.reduce((sum, h) => sum + (Number(h.totalAmount) || 0), 0) * 100) / 100,
    [historicalSales]
  );
  const totalInvoicedVal = Math.round(
    (invoices.reduce((sum, inv) => sum + (Number(inv.totalInvoiceAmount) || 0), 0) + historicalBilledVal) * 100
  ) / 100;
  const totalPaymentsVal = Math.round(
    (invoices.reduce((sum, inv) => sum + (Number(inv.paidAmount) || 0), 0) + historicalBilledVal) * 100
  ) / 100;
  const totalOutstandingVal = Math.round(
    (invoices.length > 0
      ? invoices.reduce((sum, inv) => sum + (Number(inv.balanceAmount) || 0), 0)
      : customers.reduce((sum, c) => sum + (Number(c.outstandingBalance) || 0), 0)) * 100
  ) / 100;

  const recentOrdersCount = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 86400000;
    return filteredCombinedOrders.filter(so => {
      if (!so.orderDate) return false;
      const orderTime = new Date(so.orderDate).getTime();
      return !isNaN(orderTime) && orderTime >= thirtyDaysAgo;
    }).length;
  }, [filteredCombinedOrders]);

  const pendingOrdersCount = useMemo(
    () => filteredCombinedOrders.filter(so => ['Pending', 'Confirmed', 'Production Required', 'Ready', 'Partially Dispatched', 'In Production'].includes(so.status)).length,
    [filteredCombinedOrders]
  );

  const completedOrdersCount = useMemo(
    () => filteredCombinedOrders.filter(so => ['Dispatched', 'Completed'].includes(so.status)).length,
    [filteredCombinedOrders]
  );

  return (
    <div className="space-y-3">
      {/* Compact Header */}
      <ModuleHeader className="pb-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-neutral-900">
            Sales Analytics &amp; Orders
          </h1>
          <span className="text-[11px] font-mono font-semibold text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-200">
            Booked Value: ₹{totalSalesOrdersVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </span>
          <span className="text-[11px] font-mono text-neutral-600 bg-neutral-50 px-2 py-0.5 rounded border border-neutral-200">
            {isOrderFilterActive
              ? `${filteredCombinedOrders.length} / ${combinedSalesOrders.length} Orders`
              : `${combinedSalesOrders.length} Total Orders`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refreshAllData()}
            disabled={isSyncing}
            className="px-2.5 py-1.5 bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-700 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-60"
            title="Sync latest sales data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setQuickAddType('Sales Order');
              setIsQuickAddOpen(true);
            }}
            className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Sales Order</span>
          </button>
        </div>
      </ModuleHeader>

      {/* Single Compact KPI Strip (keeps main table visible above the fold) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="bg-white border border-neutral-200 rounded-lg px-3 py-2 shadow-2xs">
          <div className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider truncate">
            Total Billed Revenue
          </div>
          <div className="text-sm sm:text-base font-bold font-mono text-blue-800 mt-0.5 truncate">
            ₹{totalInvoicedVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-neutral-400 truncate">
            {invoices.length + historicalSales.length} Sales Bills
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-lg px-3 py-2 shadow-2xs">
          <div className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wider truncate">
            Collected Payments
          </div>
          <div className="text-sm sm:text-base font-bold font-mono text-emerald-700 mt-0.5 truncate">
            ₹{totalPaymentsVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-neutral-400 truncate">
            Settled &amp; Received
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-lg px-3 py-2 shadow-2xs">
          <div className="text-[10px] font-semibold text-amber-700 uppercase tracking-wider truncate">
            Outstanding Due
          </div>
          <div className="text-sm sm:text-base font-bold font-mono text-amber-700 mt-0.5 truncate">
            ₹{totalOutstandingVal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-neutral-400 truncate">
            Pending Receivables
          </div>
        </div>

        <div className="bg-neutral-50 border border-neutral-200 rounded-lg px-3 py-2 text-center">
          <div className="text-[10px] text-neutral-500 font-semibold uppercase tracking-wider">Recent (30d)</div>
          <div className="text-base font-bold font-mono text-neutral-900 mt-0.5">{recentOrdersCount}</div>
          <div className="text-[10px] text-neutral-400">Last 30 Days</div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-center">
          <div className="text-[10px] text-amber-700 font-semibold uppercase tracking-wider">Pending</div>
          <div className="text-base font-bold font-mono text-amber-900 mt-0.5">{pendingOrdersCount}</div>
          <div className="text-[10px] text-amber-700/80">Unfulfilled</div>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-center">
          <div className="text-[10px] text-emerald-700 font-semibold uppercase tracking-wider">Completed</div>
          <div className="text-base font-bold font-mono text-emerald-900 mt-0.5">{completedOrdersCount}</div>
          <div className="text-[10px] text-emerald-700/80">Dispatched</div>
        </div>
      </div>

      {/* Main Sales Orders Table Card */}
      <div className="bg-white border border-neutral-200 rounded-xl p-3 space-y-2.5 w-full shadow-2xs">
        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
            <input
              type="text"
              placeholder="Search bill/order #, customer, product..."
              value={orderSearch}
              onChange={(e) => {
                setOrderSearch(e.target.value);
                setOrderPage(1);
              }}
              className="text-xs pl-8 pr-7 py-1.5 bg-white border border-neutral-200 rounded-md w-full outline-none text-neutral-800 focus:border-neutral-400 transition-colors"
            />
            {orderSearch && (
              <button
                type="button"
                onClick={() => {
                  setOrderSearch('');
                  setOrderPage(1);
                }}
                className="absolute right-2 top-2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="w-36">
            <CustomSelect
              value={orderBranchFilter}
              onChange={(val) => {
                setOrderBranchFilter(val);
                setOrderPage(1);
              }}
              options={[
                { value: 'All', label: 'All Plants / Sources' },
                { value: 'Bhavnagar', label: 'Bhavnagar Sale' },
                { value: 'Palej', label: 'Palej Sale' },
                { value: 'Live Order', label: 'Live Orders' },
              ]}
            />
          </div>

          <div className="w-32">
            <CustomSelect
              value={orderMonthFilter}
              onChange={(val) => {
                setOrderMonthFilter(val);
                setOrderPage(1);
              }}
              options={[
                { value: 'All', label: 'All Months' },
                ...availableOrderMonths.map(m => ({ value: m, label: formatMonthLabel(m) })),
              ]}
            />
          </div>

          <div className="w-32">
            <CustomSelect
              value={orderStatusFilter}
              onChange={(val) => {
                setOrderStatusFilter(val);
                setOrderPage(1);
              }}
              options={[
                { value: 'All', label: 'All Status' },
                { value: 'Pending', label: 'Pending / Active' },
                { value: 'Completed', label: 'Completed' },
              ]}
            />
          </div>

          <div className="w-36">
            <CustomSelect
              value={orderSortBy}
              onChange={(val) => {
                setOrderSortBy(val);
                setOrderPage(1);
              }}
              options={[
                { value: 'date-desc', label: 'Date: Newest First' },
                { value: 'date-asc', label: 'Date: Oldest First' },
                { value: 'amount-desc', label: 'Amount: High to Low' },
                { value: 'amount-asc', label: 'Amount: Low to High' },
              ]}
            />
          </div>

          {isOrderFilterActive && (
            <button
              type="button"
              onClick={() => {
                setOrderSearch('');
                setOrderBranchFilter('All');
                setOrderMonthFilter('All');
                setOrderStatusFilter('All');
                setOrderSortBy('date-desc');
                setOrderPage(1);
              }}
              className="px-2.5 py-1.5 text-[11px] font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md cursor-pointer transition-colors"
            >
              Reset
            </button>
          )}
        </div>

        {/* Table */}
        <div className="border border-neutral-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-center min-w-[850px]">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600 whitespace-nowrap">
                  <th className="p-2.5 text-center">Order</th>
                  <th className="p-2.5 text-center">Customer</th>
                  <th className="p-2.5 text-center">Date</th>
                  <th className="p-2.5 text-center">Total (₹)</th>
                  <th className="p-2.5 text-center">Dispatched</th>
                  <th className="p-2.5 text-center">Remaining</th>
                  <th className="p-2.5 text-center">Status</th>
                  <th className="p-2.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 whitespace-nowrap">
                {paginatedCombinedOrders.map(item => {
                  if (item.kind === 'historical' && item.historicalSale) {
                    const h = item.historicalSale;
                    const qty = Number(h.quantity) || 0;
                    const unitLabel = h.unit === 'Mixed' ? '' : (h.unit || 'MT');
                    const qtyText = unitLabel ? `${qty} ${unitLabel}` : `${qty}`;
                    const zeroText = unitLabel ? `0 ${unitLabel}` : '0';
                    const totalAmt = Math.round((Number(h.totalAmount) || 0) * 100) / 100;

                    return (
                      <tr key={h.id} className="hover:bg-neutral-50/50">
                        <td className="p-2.5 text-center">
                          <div className="font-mono font-bold text-neutral-900">{h.billNumber}</div>
                          <span className={`inline-block mt-0.5 text-[9px] font-semibold px-1.5 py-0.2 rounded uppercase ${
                            item.branch === 'Bhavnagar'
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              : 'bg-teal-50 text-teal-700 border border-teal-200'
                          }`}>
                            {item.branch}
                          </span>
                        </td>
                        <td className="p-2.5 text-center">
                          <div className="text-neutral-900 font-medium">{h.customerName}</div>
                          <div className="text-[11px] text-neutral-500 truncate max-w-[240px] mx-auto" title={h.productName}>
                            {h.productName}
                          </div>
                          {h.bardanBags && h.bardanBags > 0 ? (
                            <div className="text-[10px] text-emerald-700 font-medium">
                              + {h.bardanBags.toLocaleString('en-IN')} Bags Bardan
                            </div>
                          ) : null}
                        </td>
                        <td className="p-2.5 text-center text-neutral-500 font-mono text-[11px]">{h.orderDate}</td>
                        <td className="p-2.5 text-center">
                          <div className="font-mono font-bold text-neutral-900">
                            ₹{totalAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </div>
                          <div className="text-[10px] text-neutral-400 font-mono">{qtyText}</div>
                        </td>
                        <td className="p-2.5 text-center">
                          <div className="font-mono font-bold text-blue-800">{qtyText}</div>
                          <div className="text-[10px] font-mono text-blue-600">
                            ₹{totalAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </div>
                        </td>
                        <td className="p-2.5 text-center">
                          <div className="font-mono font-bold text-emerald-700">{zeroText}</div>
                          <div className="text-[10px] font-semibold text-emerald-600">Fulfilled</div>
                        </td>
                        <td className="p-2.5 text-center">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded uppercase bg-blue-100 text-blue-800">
                            {h.status || 'Dispatched'}
                          </span>
                        </td>
                        <td className="p-2.5 text-center">
                          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>Dispatched</span>
                          </span>
                        </td>
                      </tr>
                    );
                  }

                  const so = item.liveOrder!;
                  const targetProd = products.find(p => p.id === so.productId || p.productName?.toLowerCase().trim() === (so.productName || '').toLowerCase().trim());
                  const physicalStock = targetProd ? Number(targetProd.currentStockMT) : 0;
                  const totalQty = Number(so.quantityMT) || 0;
                  const dispatchedQty = Number(so.dispatchedQuantityMT) || 0;
                  const remainingQty = so.remainingQuantityMT !== undefined ? Number(so.remainingQuantityMT) : Math.max(0, totalQty - dispatchedQty);

                  const ratePerMT = so.ratePerMT || (so.totalAmount / (totalQty || 1));
                  const dispatchedVal = Math.round(dispatchedQty * ratePerMT * (1 + (so.taxPercent || 5) / 100));
                  const remainingVal = Math.max(0, so.totalAmount - dispatchedVal);

                  const isStockAvailable = physicalStock > 0;
                  const isInProduction = so.status === 'In Production';
                  const isProductionRequired = (so.status === 'Production Required' || (!isStockAvailable && so.status !== 'Ready' && so.status !== 'Confirmed' && so.status !== 'Partially Dispatched' && so.status !== 'Dispatched' && so.status !== 'Completed')) && !isInProduction;

                  const canReadyToDispatch = remainingQty > 0 && isStockAvailable && !isInProduction && !isProductionRequired && so.status !== 'Completed' && so.status !== 'Cancelled';

                  return (
                    <tr key={so.id} className="hover:bg-neutral-50/50">
                      <td className="p-2.5 text-center font-mono font-bold text-neutral-900">{so.orderNumber}</td>
                      <td className="p-2.5 text-center">
                        <div className="text-neutral-900 font-medium">{so.customerName}</div>
                        <div className="text-[11px] text-neutral-500 truncate max-w-[200px] mx-auto" title={so.productName}>
                          {so.productName}
                        </div>
                        {so.packagingMaterial && (
                          <div className="text-[10px] text-emerald-700 font-medium">
                            📦 {so.packagingMaterial} ({so.packagingUnits || Math.ceil((so.quantityMT * 1000) / (so.packSizeKg || 40))} units)
                          </div>
                        )}
                      </td>
                      <td className="p-2.5 text-center text-neutral-500 font-mono text-[11px]">{so.orderDate}</td>
                      <td className="p-2.5 text-center">
                        <div className="font-mono font-bold text-neutral-900">₹{(so.totalAmount || 0).toLocaleString('en-IN')}</div>
                        <div className="text-[10px] text-neutral-400 font-mono">{totalQty} MT</div>
                      </td>
                      <td className="p-2.5 text-center">
                        {dispatchedQty > 0 ? (
                          <div>
                            <div className="font-mono font-bold text-blue-800">{dispatchedQty} MT</div>
                            <div className="text-[10px] font-mono text-blue-600">₹{dispatchedVal.toLocaleString('en-IN')}</div>
                          </div>
                        ) : (
                          <span className="text-neutral-400 font-mono text-xs">0 MT</span>
                        )}
                      </td>
                      <td className="p-2.5 text-center">
                        {remainingQty > 0 ? (
                          <div>
                            <div className="font-mono font-bold text-neutral-900">{remainingQty} MT</div>
                            <div className="text-[10px] font-mono text-amber-700 font-semibold">₹{remainingVal.toLocaleString('en-IN')}</div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-mono font-bold text-emerald-700">0 MT</div>
                            <div className="text-[10px] font-semibold text-emerald-600">Fulfilled</div>
                          </div>
                        )}
                      </td>
                      <td className="p-2.5 text-center">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${
                          so.status === 'Completed' || remainingQty === 0 ? 'bg-emerald-100 text-emerald-800' :
                          so.status === 'Dispatched' ? 'bg-blue-100 text-blue-800' :
                          so.status === 'Partially Dispatched' ? 'bg-cyan-100 text-cyan-800 border border-cyan-200' :
                          so.status === 'Ready' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold' :
                          so.status === 'In Production' ? 'bg-amber-100 text-amber-900 border border-amber-300 font-semibold' :
                          so.status === 'Production Required' || physicalStock <= 0 ? 'bg-amber-100 text-amber-900 border border-amber-200' :
                          'bg-neutral-100 text-neutral-700'
                        }`}>
                          {remainingQty === 0 ? 'Fulfilled' : so.status}
                        </span>
                      </td>
                      <td className="p-2.5 text-center">
                        {canReadyToDispatch ? (
                          <button
                            type="button"
                            onClick={() => handleOpenDispatchModal(so)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                            title="Allocate quantity to dispatch"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Ready to Dispatch</span>
                          </button>
                        ) : isInProduction ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveModule('Production');
                              navigate('/production');
                            }}
                            className="px-2.5 py-1 bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-300 rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
                            title="Order is currently in production. Click to view in Production module."
                          >
                            <Cog className="w-3.5 h-3.5 animate-spin" />
                            <span>In Production</span>
                          </button>
                        ) : isProductionRequired ? (
                          <button
                            type="button"
                            disabled={sendingProductionOrderId === so.id}
                            onClick={() => handleSendForProduction(so)}
                            className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                            title="Send this sales order for production"
                          >
                            {sendingProductionOrderId === so.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Factory className="w-3.5 h-3.5" />
                            )}
                            <span>Send for Production</span>
                          </button>
                        ) : remainingQty === 0 ? (
                          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            <span>Dispatched</span>
                          </span>
                        ) : (
                          <span className="text-neutral-400 text-xs">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredCombinedOrders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-neutral-500">
                      <p className="mb-2 text-xs">No Sales Orders found.</p>
                      {!isOrderFilterActive && (
                        <button
                          type="button"
                          onClick={() => {
                            setQuickAddType('Sales Order');
                            setIsQuickAddOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create First Sales Order</span>
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={safeOrderPage}
            totalItems={filteredCombinedOrders.length}
            pageSize={orderPageSize}
            onPageChange={setOrderPage}
            onPageSizeChange={(size) => {
              setOrderPageSize(size);
              setOrderPage(1);
            }}
            itemLabel="orders"
          />
        </div>
      </div>

      {/* Ready to Dispatch Modal */}
      {dispatchingOrder && (() => {
        const total = Number(dispatchingOrder.quantityMT) || 0;
        const alreadyDispatched = Number(dispatchingOrder.dispatchedQuantityMT) || 0;
        const remainingOrder = dispatchingOrder.remainingQuantityMT !== undefined
          ? Number(dispatchingOrder.remainingQuantityMT)
          : Math.max(0, total - alreadyDispatched);

        const targetProd = products.find(p => p.id === dispatchingOrder.productId || p.productName?.toLowerCase().trim() === (dispatchingOrder.productName || '').toLowerCase().trim());
        const physicalStock = targetProd ? Number(targetProd.currentStockMT) : 0;
        const maxDispatchable = Math.min(remainingOrder, physicalStock);

        const enteredQty = parseFloat(dispatchQuantityInput);
        const hasInput = dispatchQuantityInput.trim() !== '' && !isNaN(enteredQty);
        const isExceedingRemaining = hasInput && enteredQty > remainingOrder;
        const isExceedingStock = hasInput && !isExceedingRemaining && enteredQty > physicalStock;
        const isInvalidOrZero = hasInput && enteredQty <= 0;
        const isValidDispatch = hasInput && enteredQty > 0 && !isExceedingRemaining && !isExceedingStock;

        const rate = dispatchingOrder.ratePerMT || (dispatchingOrder.totalAmount / (total || 1));
        const estValue = isValidDispatch ? Math.round(enteredQty * rate * (1 + (dispatchingOrder.taxPercent || 5) / 100)) : 0;
        const newRemaining = isValidDispatch ? Math.max(0, Number((remainingOrder - enteredQty).toFixed(2))) : remainingOrder;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-xl border border-neutral-200 w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="p-5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-neutral-900">
                      Ready to Dispatch: {dispatchingOrder.orderNumber}
                    </h3>
                    <p className="text-xs text-neutral-500">
                      Allocate dispatch quantity (full or partial delivery)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDispatchingOrder(null)}
                  className="text-neutral-400 hover:text-neutral-700 p-1 rounded-md transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3.5 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    Sales Order Details (Read-only)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Customer</span>
                      <span className="font-semibold text-neutral-900 block truncate" title={dispatchingOrder.customerName}>
                        {dispatchingOrder.customerName}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Product</span>
                      <span className="font-semibold text-neutral-900 block truncate" title={dispatchingOrder.productName}>
                        {dispatchingOrder.productName}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Order Date</span>
                      <span className="font-mono text-neutral-800 block">
                        {dispatchingOrder.orderDate}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Total Order Qty</span>
                      <span className="font-mono font-bold text-neutral-900 block">
                        {total} MT (₹{dispatchingOrder.totalAmount.toLocaleString('en-IN')})
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Already Dispatched</span>
                      <span className="font-mono font-bold text-blue-700 block">
                        {alreadyDispatched} MT
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[11px]">Remaining Order</span>
                      <span className="font-mono font-bold text-amber-700 block">
                        {remainingOrder} MT
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-neutral-200/80 flex items-center justify-between text-xs">
                    <span className="text-neutral-600">Available Finished Goods Stock:</span>
                    <span className={`font-mono font-bold ${physicalStock > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {physicalStock.toFixed(1)} MT in Warehouse
                    </span>
                  </div>

                  {dispatchingOrder.packagingMaterial && (
                    <div className="pt-2 border-t border-neutral-200/80 flex items-center justify-between text-xs">
                      <span className="text-neutral-600">Packaging Material:</span>
                      <span className="font-semibold text-emerald-800">
                        📦 {dispatchingOrder.packagingMaterial} ({dispatchingOrder.packagingUnits ? `${Math.ceil((Number(dispatchQuantityInput || 0) * 1000) / (dispatchingOrder.packSizeKg || 40))} units required` : ''})
                      </span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="dispatch-qty-input" className="block text-xs font-bold text-neutral-800">
                      Quantity to Dispatch Now (MT) <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setDispatchQuantityInput(String(maxDispatchable));
                        setDispatchError('');
                      }}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 underline cursor-pointer"
                    >
                      Set Max ({maxDispatchable} MT)
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      id="dispatch-qty-input"
                      type="number"
                      step="any"
                      min="0.1"
                      max={remainingOrder}
                      placeholder="Enter MT to dispatch (e.g. 20)"
                      value={dispatchQuantityInput}
                      onChange={(e) => {
                        setDispatchQuantityInput(e.target.value);
                        setDispatchError('');
                      }}
                      className={`w-full px-3.5 py-2 text-sm bg-white border rounded-lg outline-none font-mono font-bold transition-all ${isExceedingRemaining || isExceedingStock
                          ? 'border-rose-500 text-rose-900 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 bg-rose-50/20'
                          : 'border-neutral-300 text-neutral-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20'
                        }`}
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-neutral-400 font-bold">
                      MT
                    </span>
                  </div>

                  {isExceedingRemaining && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-semibold">Not acceptable: Quantity exceeds Remaining Order!</strong>
                        <span>You cannot dispatch more than the Remaining Order quantity ({remainingOrder} MT). You entered {enteredQty} MT.</span>
                      </div>
                    </div>
                  )}

                  {isExceedingStock && !isExceedingRemaining && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block font-semibold">Insufficient warehouse stock!</strong>
                        <span>Available finished goods stock is {physicalStock.toFixed(1)} MT. You cannot dispatch {enteredQty} MT.</span>
                      </div>
                    </div>
                  )}

                  {isInvalidOrZero && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 flex items-center gap-1.5 font-medium">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Please enter a quantity greater than 0 MT.</span>
                    </div>
                  )}

                  {isValidDispatch && (
                    <div className="p-3 bg-emerald-50/60 border border-emerald-200/80 rounded-lg text-xs space-y-1">
                      <div className="flex justify-between text-emerald-950 font-medium">
                        <span>This Dispatch Value (inc. 5% GST):</span>
                        <span className="font-mono font-bold">₹{estValue.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-neutral-600">
                        <span>Remaining Order after Dispatch:</span>
                        <span className="font-mono font-semibold">{newRemaining} MT</span>
                      </div>
                    </div>
                  )}

                  {dispatchError && !isExceedingRemaining && !isExceedingStock && (
                    <p className="text-xs text-rose-600 flex items-center gap-1 font-medium mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{dispatchError}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="p-4 border-t border-neutral-200 bg-neutral-50/50 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDispatchingOrder(null)}
                  className="px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-200/70 rounded-lg border border-neutral-300 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDispatch}
                  disabled={!isValidDispatch || isSubmittingDispatch}
                  className={`px-5 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 ${!isValidDispatch || isSubmittingDispatch
                      ? 'bg-neutral-200 text-neutral-400 cursor-not-allowed border border-neutral-300 shadow-none'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs'
                    }`}
                >
                  <Truck className="w-4 h-4" />
                  <span>Confirm &amp; Dispatch</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

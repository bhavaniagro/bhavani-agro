import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Users,
  Plus,
  Search,
  Building,
  Receipt,
  Truck,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Filter,
  Edit,
  Trash2,
  X,
  Check,
  RotateCcw
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ConfirmModal } from '../modals/ConfirmModal';
import { Customer } from '../../types/erp';
import { ModuleHeader } from '../common/ModuleHeader';
import { CustomSelect } from '../common/CustomSelect';
import { sortByLatest } from '../../utils/sortUtils';

export const CustomersModule: React.FC = () => {
  const {
    customers,
    salesOrders,
    historicalSales,
    invoices,
    dispatches,
    setIsQuickAddOpen,
    setQuickAddType,
    setActiveModule,
    setPrintableDoc,
    updateCustomer,
    deleteCustomer
  } = useERP();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Filter states
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [stateFilter, setStateFilter] = useState<string>('All');
  const [balanceFilter, setBalanceFilter] = useState<string>('All'); // 'All', 'has_due', 'zero_due'
  const [sortBy, setSortBy] = useState<string>('name-asc'); // 'name-asc', 'name-desc', 'code-asc', 'code-desc', 'balance-desc', 'sales-desc'
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);

  // Edit & Delete modal states
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deletingCustomerId, setDeletingCustomerId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Click outside to close filter popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    if (isFilterOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isFilterOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFilterOpen) setIsFilterOpen(false);
        if (editingCustomer) setEditingCustomer(null);
        if (deletingCustomerId) setDeletingCustomerId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editingCustomer, deletingCustomerId, isFilterOpen]);

  // Precompute exact 1-to-1 historical sales totals per customer (by customerId / customerCode)
  const historicalSalesTotalByKey = useMemo(() => {
    const map = new Map<string, number>();
    historicalSales.forEach(h => {
      const amt = Number(h.totalAmount) || 0;
      if (h.customerId) map.set(h.customerId, (map.get(h.customerId) || 0) + amt);
      if (h.customerCode) map.set(h.customerCode, (map.get(h.customerCode) || 0) + amt);
    });
    return map;
  }, [historicalSales]);

  const getCustomerDisplaySales = (c: Customer): number => {
    const stored = Number(c.totalSales) || 0;
    if (stored > 0) return stored;
    return Math.round((historicalSalesTotalByKey.get(c.id) || historicalSalesTotalByKey.get(c.code) || 0) * 100) / 100;
  };

  // Unique dynamic states and customer types from data
  const uniqueStates = useMemo(() => {
    const states = new Set<string>();
    customers.forEach(c => {
      if (c.state && c.state.trim()) {
        states.add(c.state.trim());
      }
    });
    return Array.from(states).sort();
  }, [customers]);

  const uniqueTypes = useMemo(() => {
    const types = new Set<string>([
      'Dealer',
      'Distributor',
      'Fertilizer',
      'Fertilizer Blender',
      'End User',
      'Cooperative',
      'Institutional Buyer',
      'Supplier',
      'Vendor'
    ]);
    customers.forEach(c => {
      if (c.customerType && c.customerType.trim()) {
        types.add(c.customerType.trim());
      }
    });
    return Array.from(types);
  }, [customers]);

  const isFilterActive = typeFilter !== 'All' || stateFilter !== 'All' || balanceFilter !== 'All' || sortBy !== 'name-asc';

  const activeFilterCount = [
    typeFilter !== 'All',
    stateFilter !== 'All',
    balanceFilter !== 'All',
    sortBy !== 'name-asc'
  ].filter(Boolean).length;

  const resetAllFilters = () => {
    setTypeFilter('All');
    setStateFilter('All');
    setBalanceFilter('All');
    setSortBy('name-asc');
    setSearchTerm('');
  };

  const filteredCustomers = customers
    .filter(c => {
      const searchLower = searchTerm.trim().toLowerCase();
      if (searchLower) {
        const matchesSearch =
          (c.customerName || '').toLowerCase().includes(searchLower) ||
          (c.companyName || '').toLowerCase().includes(searchLower) ||
          (c.code || '').toLowerCase().includes(searchLower) ||
          (c.gstin || '').toLowerCase().includes(searchLower) ||
          (c.state || '').toLowerCase().includes(searchLower);

        if (!matchesSearch) return false;
      }

      // Customer type filter
      if (typeFilter !== 'All' && c.customerType !== typeFilter) {
        return false;
      }

      // State filter
      if (stateFilter !== 'All' && (c.state || '').toLowerCase() !== stateFilter.toLowerCase()) {
        return false;
      }

      // Outstanding balance filter
      if (balanceFilter === 'has_due' && (Number(c.outstandingBalance) || 0) <= 0) {
        return false;
      }
      if (balanceFilter === 'zero_due' && (Number(c.outstandingBalance) || 0) > 0) {
        return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'name-asc') {
        return (a.customerName || '').localeCompare(b.customerName || '', undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'name-desc') {
        return (b.customerName || '').localeCompare(a.customerName || '', undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'code-asc') {
        return (a.code || '').localeCompare(b.code || '', undefined, { numeric: true });
      }
      if (sortBy === 'code-desc') {
        return (b.code || '').localeCompare(a.code || '', undefined, { numeric: true });
      }
      if (sortBy === 'balance-desc') {
        return (Number(b.outstandingBalance) || 0) - (Number(a.outstandingBalance) || 0);
      }
      if (sortBy === 'sales-desc') {
        return getCustomerDisplaySales(b) - getCustomerDisplaySales(a);
      }
      return (a.customerName || '').localeCompare(b.customerName || '', undefined, { sensitivity: 'base' });
    });

  const activeCustomer = (selectedCustomer && filteredCustomers.some(c => c.id === selectedCustomer.id))
    ? selectedCustomer
    : filteredCustomers[0];

  const isCustomerMatch = (recordCustomerId?: string, recordCustomerName?: string, customer?: Customer) => {
    if (!customer) return false;
    if (recordCustomerId && (recordCustomerId === customer.id || recordCustomerId === customer.code)) return true;
    if (customers.length === 1) return true; // Single active customer fallback
    if (!recordCustomerName) return false;

    const recName = recordCustomerName.toLowerCase().trim();
    const cName = (customer.customerName || '').toLowerCase().trim();
    const compName = (customer.companyName || '').toLowerCase().trim();

    if (cName && (recName.includes(cName) || cName.includes(recName))) return true;
    if (compName && (recName.includes(compName) || compName.includes(recName))) return true;

    const firstWordRec = recName.split(' ')[0];
    const firstWordCust = cName.split(' ')[0];
    if (firstWordRec && firstWordCust && firstWordRec.length > 2 && firstWordRec === firstWordCust) return true;

    return false;
  };

  // 360 Degree Customer Profile data
  const custOrders = activeCustomer ? sortByLatest(salesOrders.filter(s => isCustomerMatch(s.customerId, s.customerName, activeCustomer))) : [];
  // Strict 1-to-1 match for historicalSales by customerId / customerCode (no fuzzy name fallback)
  const custHistoricalSales = useMemo(() => {
    if (!activeCustomer) return [];
    return sortByLatest(
      historicalSales.filter(h =>
        (h.customerId && h.customerId === activeCustomer.id) ||
        (h.customerCode && h.customerCode === activeCustomer.code)
      )
    );
  }, [activeCustomer, historicalSales]);

  const combinedRecentOrders = useMemo(() => {
    const liveRows = custOrders.map(o => ({
      id: o.id,
      orderNumber: o.orderNumber,
      orderDate: o.orderDate || o.deliveryDate || '',
      productName: o.productName,
      sublabel: o.packagingMaterial ? `${o.packagingUnits || 0} ${o.packagingMaterial}` : '',
      quantityText: `${o.quantityMT} MT`,
      totalAmount: Number(o.totalAmount) || 0,
      status: o.status,
      branch: '' as string,
      isHistorical: false
    }));

    const histRows = custHistoricalSales.map(h => ({
      id: h.id,
      orderNumber: h.billNumber,
      orderDate: h.orderDate || '',
      productName: h.productName,
      sublabel: h.bardanBags && h.bardanBags > 0 ? `+ ${h.bardanBags.toLocaleString('en-IN')} Bags Bardan` : '',
      quantityText: h.unit === 'Mixed' ? `${h.quantity}` : `${h.quantity} ${h.unit}`,
      totalAmount: Number(h.totalAmount) || 0,
      status: h.status || 'Dispatched',
      branch: h.branch === 'Bhavnagar Sale' ? 'Bhavnagar' : 'Palej',
      isHistorical: true
    }));

    return [...liveRows, ...histRows].sort((a, b) => {
      const tA = a.orderDate ? new Date(a.orderDate).getTime() : 0;
      const tB = b.orderDate ? new Date(b.orderDate).getTime() : 0;
      if (tA !== tB) return tB - tA;
      return b.id.localeCompare(a.id);
    });
  }, [custOrders, custHistoricalSales]);

  const custInvoices = activeCustomer ? sortByLatest(invoices.filter(i => isCustomerMatch(i.customerId, i.customerName, activeCustomer))) : [];
  const custDispatches = activeCustomer ? sortByLatest(dispatches.filter(d => isCustomerMatch(d.customerId, d.customerName, activeCustomer))) : [];

  const activeCustOrders = custOrders.filter(o => o.status !== 'Cancelled' && o.status !== 'Rejected');
  const usedCustCredit = activeCustOrders.reduce((acc, curr) => acc + curr.totalAmount, 0);
  const availableCustCredit = activeCustomer ? Math.max(0, activeCustomer.creditLimit - usedCustCredit) : 0;
  const custTotalSalesAmount = Math.round(
    ((activeCustomer ? Number(activeCustomer.totalSales) || 0 : 0) ||
      combinedRecentOrders.reduce((acc, curr) => acc + curr.totalAmount, 0)) * 100
  ) / 100;

  return (
    <div className="space-y-6 lg:space-y-0 lg:flex lg:flex-col lg:gap-4 lg:h-[calc(100vh-6.5rem)]">
      {/* Header */}
      <ModuleHeader className="lg:shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              Customer Master &amp; 360° Account Profiles
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">
              {isFilterActive || searchTerm ? (
                `${filteredCustomers.length} of ${customers.length} Customers`
              ) : (
                `${customers.length} Verified Distributors & Dealers`
              )}
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Credit limits, billing/shipping GST addresses, sales order histories, invoices, and dispatch logs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Filters Popover Button */}
          <div className="relative" ref={filterRef}>
            <button
              type="button"
              id="customer-filter-btn"
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 border transition-all cursor-pointer whitespace-nowrap ${isFilterActive
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900 shadow-2xs font-semibold'
                  : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300 shadow-2xs'
                }`}
              title="More customer filters"
            >
              <Filter className={`w-3.5 h-3.5 ${isFilterActive ? 'text-emerald-700' : 'text-neutral-500'}`} />
              <span>Filter</span>
              <ChevronDown className={`w-3 h-3 text-neutral-400 transition-transform duration-200 ${isFilterOpen ? 'rotate-180 text-neutral-700' : ''}`} />
              {activeFilterCount > 0 && (
                <span className="w-4 h-4 rounded-full bg-emerald-700 text-white text-[10px] font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Dropdown Popover */}
            {isFilterOpen && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-xl shadow-xl border border-neutral-200 p-4 z-40 space-y-3.5 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                  <div className="flex items-center gap-1.5 font-semibold text-neutral-900">
                    <Filter className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Customer Filters</span>
                  </div>
                  {isFilterActive && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="text-[11px] text-neutral-500 hover:text-rose-600 cursor-pointer transition-colors"
                    >
                      Reset All
                    </button>
                  )}
                </div>

                {/* State filter inside popover */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-neutral-700">
                    State / Region
                  </label>
                  <CustomSelect
                    value={stateFilter}
                    onChange={setStateFilter}
                    options={[
                      { value: 'All', label: 'All States' },
                      ...uniqueStates.map(s => ({ value: s, label: s }))
                    ]}
                  />
                </div>

                {/* Customer Type inside popover */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-neutral-700">
                    Customer Type
                  </label>
                  <CustomSelect
                    value={typeFilter}
                    onChange={setTypeFilter}
                    options={[
                      { value: 'All', label: 'All Customer Types' },
                      ...uniqueTypes.map(t => ({ value: t, label: t }))
                    ]}
                  />
                </div>

                {/* Outstanding Dues */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-neutral-700">
                    Outstanding Dues
                  </label>
                  <CustomSelect
                    value={balanceFilter}
                    onChange={setBalanceFilter}
                    options={[
                      { value: 'All', label: 'All Balances' },
                      { value: 'has_due', label: 'With Outstanding Dues (> ₹0)' },
                      { value: 'zero_due', label: 'No Dues / Zero Balance (₹0)' }
                    ]}
                  />
                </div>

                {/* Sort Order */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-neutral-700">
                    Sort Order
                  </label>
                  <CustomSelect
                    value={sortBy}
                    onChange={setSortBy}
                    options={[
                      { value: 'name-asc', label: 'Customer Name (A to Z)' },
                      { value: 'name-desc', label: 'Customer Name (Z to A)' },
                      { value: 'code-asc', label: 'Customer Code (Ascending: CUST-001...)' },
                      { value: 'code-desc', label: 'Customer Code (Descending: CUST-202...)' },
                      { value: 'balance-desc', label: 'Highest Outstanding Dues' },
                      { value: 'sales-desc', label: 'Highest Lifetime Sales' }
                    ]}
                  />
                </div>

                {/* Popover footer */}
                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                  <span className="text-[10px] text-neutral-500">
                    Showing {filteredCustomers.length} of {customers.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(false)}
                    className="px-3 py-1 bg-neutral-900 hover:bg-neutral-800 text-white rounded text-xs font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Reset button if active */}
          {isFilterActive && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-2.5 py-1.5 text-xs text-neutral-600 hover:text-rose-600 border border-neutral-200 hover:border-rose-200 rounded-md bg-white hover:bg-rose-50 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-2xs"
              title="Reset all filters"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}

          {/* Add Customer Button */}
          <button
            onClick={() => {
              setQuickAddType('Customer');
              setIsQuickAddOpen(true);
            }}
            className="px-3.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Customer</span>
          </button>
        </div>
      </ModuleHeader>

      {/* Main Split: Directory on Left, Profile View on Right (Independent Scrolling Panes) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:flex-1 lg:min-h-0">
        {/* Left: Customer List */}
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs flex flex-col lg:h-full lg:min-h-0">
          <div className="p-3 bg-neutral-50 border-b border-neutral-200 flex items-center gap-2 shrink-0">
            <Search className="w-3.5 h-3.5 text-neutral-400" />
            <input
              type="text"
              placeholder="Search customer, code, state, GST..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="text-xs bg-transparent outline-none w-full text-neutral-900 placeholder:text-neutral-400"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="divide-y divide-neutral-100 max-h-[500px] lg:max-h-none lg:flex-1 overflow-y-auto overscroll-contain">
            {filteredCustomers.length > 0 ? (
              filteredCustomers.map(c => (
                <div
                  key={c.id}
                  onClick={() => {
                    setSelectedCustomer(c);
                    rightPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`p-3.5 cursor-pointer transition-colors text-xs space-y-1 ${activeCustomer?.id === c.id
                    ? 'bg-emerald-50/60 border-l-4 border-l-emerald-600'
                    : 'hover:bg-neutral-50/70'
                    }`}
                >
                  <div className="flex items-center justify-between font-bold text-neutral-900">
                    <span>{c.customerName}</span>
                    <span className="font-mono text-neutral-500 font-semibold">{c.code}</span>
                  </div>
                  <div className="text-[11px] text-neutral-500">
                    {c.contactPerson ? `${c.contactPerson} · ${c.state || ''}` : (c.state || 'Gujarat')}
                  </div>
                  <div className="text-[10px] text-neutral-400 font-mono flex items-center justify-between pt-1">
                    <span>Sales: ₹{getCustomerDisplaySales(c).toLocaleString('en-IN')}</span>
                    <span className={(Number(c.outstandingBalance) || 0) > 0 ? 'text-amber-800 font-bold' : 'text-emerald-700'}>
                      Due: ₹{(Number(c.outstandingBalance) || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-neutral-400 text-xs italic space-y-2">
                <div>No customers found matching your criteria.</div>
                {(isFilterActive || searchTerm) && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-xs text-emerald-700 hover:text-emerald-800 font-semibold underline cursor-pointer not-italic"
                  >
                    Reset all filters
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: 360 Degree Customer Profile */}
        <div
          ref={rightPanelRef}
          className="lg:col-span-2 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:pr-1 overscroll-contain space-y-4"
        >
          {activeCustomer ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-5 shadow-2xs text-xs">
              {/* Profile Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-neutral-200 pb-4 gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-emerald-800 font-bold uppercase tracking-wider">
                      {activeCustomer.code} · {activeCustomer.customerType}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-neutral-900 mt-0.5">
                    {activeCustomer.customerName}
                  </h2>
                  <div className="text-[11px] text-neutral-500">
                    {activeCustomer.contactPerson} · {activeCustomer.mobile} · {activeCustomer.email}
                  </div>
                </div>

                <div className="flex sm:flex-col items-end justify-between sm:justify-start gap-2">
                  <div className="text-right">
                    <div className="text-[11px] text-neutral-500">Credit Limit:</div>
                    <div className="font-mono font-bold text-sm text-neutral-900">
                      ₹{activeCustomer.creditLimit.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] text-neutral-500 mt-1">Available Credit:</div>
                    <div className={`font-mono font-bold text-sm ${availableCustCredit > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      ₹{availableCustCredit.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] font-mono text-neutral-400">Utilized: ₹{usedCustCredit.toLocaleString('en-IN')} · {activeCustomer.paymentTerms}</div>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <button
                      onClick={() => setEditingCustomer(activeCustomer)}
                      className="px-2.5 py-1 bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-700 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit className="w-3 h-3 text-neutral-600" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => setDeletingCustomerId(activeCustomer.id)}
                      className="px-2.5 py-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3 text-rose-600" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Stat Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-200">
                  <div className="text-neutral-500 text-[10px]">Lifetime Sales</div>
                  <div className="font-mono font-bold text-sm text-neutral-900 mt-1">
                    ₹{custTotalSalesAmount.toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-200">
                  <div className="text-neutral-500 text-[10px]">Available Credit Limit</div>
                  <div className={`font-mono font-bold text-sm mt-1 ${availableCustCredit > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    ₹{availableCustCredit.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[9px] text-neutral-400">of ₹{activeCustomer.creditLimit.toLocaleString('en-IN')}</div>
                </div>

                <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-200">
                  <div className="text-neutral-500 text-[10px]">Total Orders</div>
                  <div className="font-mono font-bold text-sm text-neutral-900 mt-1">
                    {combinedRecentOrders.length} Bookings
                  </div>
                  <div className="text-[9px] text-neutral-400">{activeCustOrders.length} active</div>
                </div>

                <div className="bg-neutral-50 p-3 rounded-lg border border-neutral-200">
                  <div className="text-neutral-500 text-[10px]">Assigned Sales Head</div>
                  <div className="font-bold text-sm text-neutral-900 mt-1">
                    {activeCustomer.assignedSalesperson.split(' ')[0]}
                  </div>
                </div>
              </div>

              {/* GST & Addresses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-neutral-50/60 p-3 rounded-lg border border-neutral-200 text-[11px]">
                <div>
                  <span className="font-bold text-neutral-900">Billing Address &amp; GSTIN:</span>
                  <div className="text-neutral-600 mt-0.5">{activeCustomer.billingAddress}</div>
                  <div className="font-mono font-bold text-neutral-900 mt-1">GSTIN: {activeCustomer.gstin}</div>
                </div>
                <div>
                  <span className="font-bold text-neutral-900">Delivery / Shipping Destination:</span>
                  <div className="text-neutral-600 mt-0.5">{activeCustomer.shippingAddress}</div>
                  <div className="text-neutral-500 mt-1">State: {activeCustomer.state}</div>
                </div>
              </div>

              {/* Order History */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-neutral-900">
                    Recent Orders &amp; Delivery Status
                  </h3>
                  <button
                    onClick={() => {
                      setQuickAddType('Sales Order');
                      setIsQuickAddOpen(true);
                    }}
                    className="text-[11px] text-emerald-700 font-semibold hover:underline cursor-pointer"
                  >
                    + Place Order
                  </button>
                </div>

                <div className="border border-neutral-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-xs text-center min-w-[500px]">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600 whitespace-nowrap">
                        <th className="text-center p-2">Order</th>
                        <th className="text-center p-2">Date</th>
                        <th className="text-center p-2">Product</th>
                        <th className="p-2 text-center">Quantity</th>
                        <th className="p-2 text-center">Amount (₹)</th>
                        <th className="text-center p-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {combinedRecentOrders.map(o => (
                        <tr key={o.id} className="hover:bg-neutral-50/50">
                          <td className="text-center p-2 font-mono font-bold text-neutral-900 whitespace-nowrap">{o.orderNumber}</td>
                          <td className="text-center p-2 font-mono text-neutral-600 whitespace-nowrap">{o.orderDate || '—'}</td>
                          <td className="text-center p-2 text-neutral-800 font-medium">
                            <div>{o.productName}</div>
                            {o.sublabel && (
                              <div className="text-[10px] text-neutral-400 font-mono">{o.sublabel}</div>
                            )}
                          </td>
                          <td className="p-2 text-center font-mono tabular-nums whitespace-nowrap">{o.quantityText}</td>
                          <td className="p-2 text-center font-mono tabular-nums font-bold whitespace-nowrap">
                            ₹{o.totalAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="text-center p-2 whitespace-nowrap">
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${
                              o.isHistorical
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-neutral-100 text-neutral-700'
                            }`}>
                              {o.branch ? `${o.status} · ${o.branch}` : o.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {combinedRecentOrders.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-neutral-500">
                            <p className="text-xs">No orders found for this customer.</p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Invoices & Receivables */}
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-neutral-900 mb-2">
                  Invoices &amp; Payment Ledger
                </h3>
                <div className="border border-neutral-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-xs text-center min-w-[500px]">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600 whitespace-nowrap">
                        <th className="text-center p-2">Invoice</th>
                        <th className="text-center p-2">Date</th>
                        <th className="p-2 text-center">Total (₹)</th>
                        <th className="p-2 text-center">Balance Due</th>
                        <th className="text-center p-2">Payment Status</th>
                        <th className="p-2 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {custInvoices.map(inv => (
                        <tr key={inv.id} className="hover:bg-neutral-50/50">
                          <td className="text-center p-2 font-mono font-bold text-neutral-900">{inv.invoiceNumber}</td>
                          <td className="text-center p-2 text-neutral-600">{inv.invoiceDate}</td>
                          <td className="p-2 text-center font-mono tabular-nums font-bold">
                            ₹{inv.totalInvoiceAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="p-2 text-center font-mono tabular-nums text-amber-800 font-semibold">
                            ₹{inv.balanceAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="text-center p-2">
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${inv.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-800' :
                              inv.paymentStatus === 'Overdue' ? 'bg-rose-100 text-rose-800' :
                                'bg-amber-100 text-amber-800'
                              }`}>
                              {inv.paymentStatus}
                            </span>
                          </td>
                          <td className="p-2 text-center">
                            <button
                              onClick={() => setPrintableDoc({ type: 'invoice', data: inv })}
                              className="px-2 py-0.5 bg-white border border-neutral-300 rounded text-[11px] font-medium text-neutral-700 cursor-pointer"
                            >
                              Print
                            </button>
                          </td>
                        </tr>
                      ))}
                      {custInvoices.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-neutral-500">
                            <p className="text-xs">No invoices found for this customer.</p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-16 text-neutral-400 text-xs bg-white rounded-xl border border-neutral-200">
              Select a customer from the left directory to view full profile.
            </div>
          )}
        </div>
      </div>

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditingCustomer(null); }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-neutral-200 rounded-xl shadow-xl max-w-lg w-full overflow-hidden text-xs my-auto"
          >
            <div className="flex items-center justify-between p-4 border-b border-neutral-200 bg-neutral-50">
              <div className="font-bold text-neutral-900">Edit Customer: {editingCustomer.code}</div>
              <button
                onClick={() => setEditingCustomer(null)}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSubmitting(true);
                try {
                  await updateCustomer(editingCustomer.id, editingCustomer);
                  setEditingCustomer(null);
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="p-4 space-y-3 max-h-[75vh] overflow-y-auto"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Customer Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCustomer.customerName}
                    onChange={(e) => setEditingCustomer({ ...editingCustomer, customerName: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Company Name <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCustomer.companyName}
                    onChange={(e) => setEditingCustomer({ ...editingCustomer, companyName: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Contact Person <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCustomer.contactPerson}
                    onChange={(e) => setEditingCustomer({ ...editingCustomer, contactPerson: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                    Mobile <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCustomer.mobile}
                    onChange={(e) => setEditingCustomer({ ...editingCustomer, mobile: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Email</label>
                  <input
                    type="email"
                    value={editingCustomer.email}
                    onChange={(e) => setEditingCustomer({ ...editingCustomer, email: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">GSTIN</label>
                  <input
                    type="text"
                    value={editingCustomer.gstin}
                    onChange={(e) => setEditingCustomer({ ...editingCustomer, gstin: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900 uppercase font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">State</label>
                  <input
                    type="text"
                    value={editingCustomer.state}
                    onChange={(e) => setEditingCustomer({ ...editingCustomer, state: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Customer Type</label>
                  <CustomSelect
                    value={editingCustomer.customerType}
                    onChange={(val) => setEditingCustomer({ ...editingCustomer, customerType: val as any })}
                    options={[
                      'Dealer',
                      'Supplier',
                      'Vendor',
                      'End User',
                      'Fertilizer',
                      ...(editingCustomer.customerType && !['Dealer', 'Supplier', 'Vendor', 'End User', 'Fertilizer'].includes(editingCustomer.customerType)
                        ? [editingCustomer.customerType]
                        : [])
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">Billing Address</label>
                <textarea
                  rows={2}
                  value={editingCustomer.billingAddress}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, billingAddress: e.target.value })}
                  className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">Shipping Address</label>
                <textarea
                  rows={2}
                  value={editingCustomer.shippingAddress}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, shippingAddress: e.target.value })}
                  className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Credit Limit (₹)</label>
                  <input
                    type="number"
                    value={editingCustomer.creditLimit}
                    onChange={(e) => setEditingCustomer({ ...editingCustomer, creditLimit: Number(e.target.value) })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-neutral-600 mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={editingCustomer.paymentTerms}
                    onChange={(e) => setEditingCustomer({ ...editingCustomer, paymentTerms: e.target.value })}
                    className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">Assigned Sales Head / Executive</label>
                <input
                  type="text"
                  value={editingCustomer.assignedSalesperson || ''}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, assignedSalesperson: e.target.value })}
                  placeholder="Enter assigned salesperson"
                  className="w-full p-2 bg-neutral-50 border border-neutral-200 rounded text-xs outline-none focus:border-neutral-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="px-3 py-1.5 bg-white border border-neutral-300 hover:bg-neutral-50 text-neutral-700 rounded text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded text-xs font-semibold cursor-pointer"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Customer Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingCustomerId)}
        title="Delete Customer Record"
        message="Are you sure you want to delete this customer? This action will remove the record from Firestore and update your directory."
        confirmText="Delete Customer"
        isDangerous={true}
        isLoading={isSubmitting}
        onClose={() => setDeletingCustomerId(null)}
        onConfirm={async () => {
          if (!deletingCustomerId) return;
          const id = deletingCustomerId;
          setDeletingCustomerId(null);
          if (selectedCustomer?.id === id) {
            setSelectedCustomer(null);
          }
          await deleteCustomer(id);
        }}
      />
    </div>
  );
};

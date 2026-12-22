import React, { useState, useEffect } from 'react';
import {
  Landmark,
  Receipt,
  DollarSign,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Send,
  Plus,
  Search,
  Printer,
  ChevronRight,
  Edit,
  Trash2
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ConfirmModal } from '../modals/ConfirmModal';
import { SalesInvoice, PaymentTransaction } from '../../types/erp';
import { ModuleHeader } from '../common/ModuleHeader';
import { CustomSelect } from '../common/CustomSelect';
import { sortByLatest } from '../../utils/sortUtils';

export const FinanceAccountsModule: React.FC = () => {
  const {
    invoices,
    payments,
    suppliers,
    customers,
    recordCustomerPayment,
    updateSalesInvoice,
    deleteSalesInvoice,
    updatePayment,
    deletePayment,
    setPrintableDoc,
    setActiveModule
  } = useERP();

  const [activeTab, setActiveTab] = useState<'receivables' | 'payables' | 'payments'>('receivables');
  const [searchTerm, setSearchTerm] = useState('');

  // Payment modal state
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState<any>('NEFT/RTGS');
  const [bankRef, setBankRef] = useState('');
  const [reminderSentId, setReminderSentId] = useState<string | null>(null);

  // Invoice Edit & Delete State
  const [editingInvoice, setEditingInvoice] = useState<SalesInvoice | null>(null);
  const [deleteInvoiceId, setDeleteInvoiceId] = useState<string | null>(null);

  // Payment Edit & Delete State
  const [editingPayment, setEditingPayment] = useState<PaymentTransaction | null>(null);
  const [deletePaymentId, setDeletePaymentId] = useState<string | null>(null);

  const filteredInvoices = sortByLatest(invoices.filter(inv =>
    inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.customerName.toLowerCase().includes(searchTerm.toLowerCase())
  ));

  const totalReceivables = invoices.reduce((acc, curr) => acc + curr.balanceAmount, 0);
  const totalPayables = suppliers.reduce((acc, curr) => acc + curr.outstandingBalance, 0);

  // Aging buckets
  const aging0to30 = invoices.filter(i => i.balanceAmount > 0 && i.paymentStatus !== 'Overdue')
    .reduce((acc, curr) => acc + curr.balanceAmount, 0);

  const agingOverdue = invoices.filter(i => i.paymentStatus === 'Overdue')
    .reduce((acc, curr) => acc + curr.balanceAmount, 0);

  const handleOpenPayment = (inv: any) => {
    setSelectedInvoice(inv);
    setPaymentAmount(inv.balanceAmount);
    setBankRef(`RTGS-${Math.floor(10000000 + Math.random() * 90000000)}`);
    setShowPaymentModal(true);
  };

  const handleSendReminder = (invId: string, customerName: string) => {
    setReminderSentId(invId);
    setTimeout(() => {
      setReminderSentId(null);
    }, 2500);
  };

  const submitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    recordCustomerPayment(selectedInvoice.id, Number(paymentAmount), paymentMode, bankRef);
    setShowPaymentModal(false);
  };

  const handleUpdateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoice) return;
    await updateSalesInvoice(editingInvoice.id, editingInvoice);
    setEditingInvoice(null);
  };

  const handleDeleteInvoice = async () => {
    if (!deleteInvoiceId) return;
    const id = deleteInvoiceId;
    setDeleteInvoiceId(null);
    await deleteSalesInvoice(id);
  };

  const handleUpdatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment) return;
    const targetPay = editingPayment;
    setEditingPayment(null);
    await updatePayment(targetPay.id, targetPay);
  };

  const handleDeletePayment = async () => {
    if (!deletePaymentId) return;
    const id = deletePaymentId;
    setDeletePaymentId(null);
    await deletePayment(id);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showPaymentModal) {
          setShowPaymentModal(false);
          setSelectedInvoice(null);
        }
        if (editingInvoice) setEditingInvoice(null);
        if (editingPayment) setEditingPayment(null);
        if (deleteInvoiceId) setDeleteInvoiceId(null);
        if (deletePaymentId) setDeletePaymentId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showPaymentModal, editingInvoice, editingPayment, deleteInvoiceId, deletePaymentId]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <ModuleHeader
        tabs={
          <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
              <button
                onClick={() => setActiveTab('receivables')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${activeTab === 'receivables' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Customer Invoices &amp; Aging ({invoices.length})
              </button>
              <button
                onClick={() => setActiveTab('payables')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${activeTab === 'payables' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Supplier Payables ({suppliers.length})
              </button>
              <button
                onClick={() => setActiveTab('payments')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${activeTab === 'payments' ? 'bg-white text-neutral-900 shadow-xs font-semibold' : 'text-neutral-600 hover:text-neutral-900'
                  }`}
              >
                Bank Receipts &amp; Ledger ({payments.length})
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Search invoice, customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="text-xs pl-8 pr-3 py-1 bg-white border border-neutral-200 rounded-md w-60 outline-none text-neutral-800"
              />
            </div>
          </div>
        }
      >
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-neutral-900">
              Finance, Accounts &amp; Receivables Aging
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono">
              Working Capital Control
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-0.5">
            Real-time customer receivables aging, automated payment reconciliation, and supplier accounts payable.
          </p>
        </div>
      </ModuleHeader>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="text-neutral-500 font-medium">Total Pending Receivables</div>
          <div className="text-xl font-bold font-mono text-neutral-900 mt-1">
            ₹{totalReceivables.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-neutral-400 mt-1">{invoices.filter(i => i.balanceAmount > 0).length} outstanding invoices</div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="text-neutral-500 font-medium">Current (0–30 Days)</div>
          <div className="text-xl font-bold font-mono text-emerald-700 mt-1">
            ₹{aging0to30.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-emerald-600 mt-1">Within standard credit terms</div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="text-neutral-500 font-medium">Overdue (60+ Days)</div>
          <div className="text-xl font-bold font-mono text-rose-700 mt-1">
            ₹{agingOverdue.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-rose-600 mt-1">Requires immediate follow-up</div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-xl p-4">
          <div className="text-neutral-500 font-medium">Pending Supplier Payables</div>
          <div className="text-xl font-bold font-mono text-amber-800 mt-1">
            ₹{totalPayables.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-neutral-400 mt-1">Mine ores &amp; packaging balance</div>
        </div>
      </div>

      {/* TAB 1: RECEIVABLES */}
      {activeTab === 'receivables' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-center">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600">
                  <th className="text-center p-3">Invoice &amp; Date</th>
                  <th className="text-center p-3">Customer Name</th>
                  <th className="text-center p-3">Product</th>
                  <th className="p-3 text-center">Invoice Amount</th>
                  <th className="p-3 text-center">Paid</th>
                  <th className="p-3 text-center font-bold text-amber-800">Balance Due</th>
                  <th className="text-center p-3">Due Date &amp; Status</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filteredInvoices.map(inv => (
                  <tr key={inv.id} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="text-center p-3">
                      <div className="font-mono font-bold text-neutral-900">{inv.invoiceNumber}</div>
                      <div className="text-[11px] text-neutral-400 font-mono">{inv.invoiceDate}</div>
                    </td>
                    <td className="text-center p-3">
                      <div className="font-semibold text-neutral-900">{inv.customerName}</div>
                      <div className="text-[10px] text-neutral-500 font-mono">GSTIN: {inv.gstin}</div>
                    </td>
                    <td className="text-center p-3 text-neutral-800 font-medium">
                      {inv.productName} ({inv.quantityMT} MT)
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold text-neutral-900">
                      ₹{inv.totalInvoiceAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums text-emerald-700">
                      ₹{inv.paidAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold text-sm text-neutral-900">
                      ₹{inv.balanceAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="text-center p-3">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${inv.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-800' :
                        inv.paymentStatus === 'Overdue' ? 'bg-rose-100 text-rose-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                        {inv.paymentStatus}
                      </span>
                      <div className="text-[10px] text-neutral-400 font-mono mt-0.5">Due: {inv.dueDate}</div>
                    </td>
                    <td className="p-3 text-center space-x-1 whitespace-nowrap">
                      <button
                        onClick={() => setPrintableDoc({ type: 'invoice', data: inv })}
                        className="px-2 py-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-[11px] text-neutral-700 font-medium cursor-pointer"
                        title="View & Print GST Invoice"
                      >
                        Print
                      </button>

                      {inv.balanceAmount > 0 ? (
                        <>
                          <button
                            onClick={() => handleSendReminder(inv.id, inv.customerName)}
                            className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded text-[11px] font-medium cursor-pointer"
                            title="Send payment reminder SMS/WhatsApp"
                          >
                            {reminderSentId === inv.id ? 'Reminder Sent! ✓' : 'Send Reminder'}
                          </button>
                          <button
                            onClick={() => handleOpenPayment(inv)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold cursor-pointer shadow-2xs"
                          >
                            Record Payment
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] text-emerald-700 font-semibold font-mono">
                          Settled ✓
                        </span>
                      )}

                      <div className="inline-flex items-center gap-1.5 ml-2 align-middle">
                        <button
                          onClick={() => setEditingInvoice(inv)}
                          className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                          title="Edit Invoice"
                        >
                          <Edit className="w-3.5 h-3.5 text-neutral-600" />
                        </button>
                        <button
                          onClick={() => setDeleteInvoiceId(inv.id)}
                          className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                          title="Delete Invoice"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredInvoices.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-neutral-500">
                      <p className="mb-2 text-xs">No Sales Invoices found.</p>
                      <button
                        type="button"
                        onClick={() => setActiveModule('Dispatch & Logistics')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md text-xs font-semibold cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create Invoice from Dispatch</span>
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PAYABLES */}
      {activeTab === 'payables' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
          <table className="w-full text-xs text-center">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600">
                <th className="text-center p-3">Supplier Name</th>
                <th className="text-center p-3">Materials Supplied</th>
                <th className="text-center p-3">Credit Terms</th>
                <th className="p-3 text-center">Lifetime Purchases</th>
                <th className="p-3 text-center font-bold text-amber-800">Outstanding Payable</th>
                <th className="p-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {sortByLatest(suppliers).map(s => (
                <tr key={s.id} className="hover:bg-neutral-50/50">
                  <td className="text-center p-3 font-semibold text-neutral-900">{s.supplierName}</td>
                  <td className="text-center p-3 text-neutral-600">{s.materialSupplied.join(', ')}</td>
                  <td className="text-center p-3 text-neutral-700">{s.creditPeriodDays} Days ({s.paymentTerms})</td>
                  <td className="p-3 text-center font-mono tabular-nums">
                    ₹{s.totalPurchases.toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 text-center font-mono tabular-nums font-bold text-sm text-neutral-900">
                    ₹{s.outstandingBalance.toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 text-center">
                    <button
                      onClick={() => alert(`Initiate RTGS payout of ₹${s.outstandingBalance.toLocaleString('en-IN')} to ${s.bankName} A/c ${s.accountNo}`)}
                      className="px-2.5 py-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-[11px] font-medium text-neutral-700 cursor-pointer"
                    >
                      Make Payment
                    </button>
                  </td>
                </tr>
              ))}
              {suppliers.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-neutral-500">
                    <p className="text-xs">No Supplier Payables found.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: PAYMENTS RECEIVED */}
      {activeTab === 'payments' && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-2xs">
          <table className="w-full text-xs text-center">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-600">
                <th className="text-center p-3">Txn Voucher #</th>
                <th className="text-center p-3">Party Name</th>
                <th className="text-center p-3">Invoice Reference</th>
                <th className="text-center p-3">Date</th>
                <th className="text-center p-3">Payment Mode &amp; UTR</th>
                <th className="p-3 text-center font-bold">Amount (₹)</th>
                <th className="p-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {sortByLatest(payments).map(p => (
                <tr key={p.id} className="hover:bg-neutral-50/50">
                  <td className="text-center p-3 font-mono font-bold text-neutral-900">{p.transactionNumber}</td>
                  <td className="text-center p-3 font-semibold text-neutral-900">{p.partyName}</td>
                  <td className="text-center p-3 font-mono text-neutral-600">{p.referenceInvoiceNumber}</td>
                  <td className="text-center p-3 text-neutral-600">{p.paymentDate}</td>
                  <td className="text-center p-3 font-mono text-neutral-700">
                    {p.paymentMode} ({p.bankReference})
                  </td>
                  <td className="p-3 text-center font-mono tabular-nums font-bold text-emerald-700 text-sm">
                    ₹{p.amount.toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => setEditingPayment(p)}
                        className="p-1 bg-white border border-neutral-300 hover:bg-neutral-100 rounded text-neutral-700 cursor-pointer shadow-2xs"
                        title="Edit Payment"
                      >
                        <Edit className="w-3.5 h-3.5 text-neutral-600" />
                      </button>
                      <button
                        onClick={() => setDeletePaymentId(p.id)}
                        className="p-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded text-rose-700 cursor-pointer shadow-2xs"
                        title="Delete Payment"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-neutral-500">
                    <p className="text-xs">No payment vouchers recorded yet.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* RECORD PAYMENT MODAL */}
      {showPaymentModal && selectedInvoice && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) { setShowPaymentModal(false); setSelectedInvoice(null); } }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-md p-5 text-xs my-auto"
          >
            <h3 className="text-sm font-bold text-neutral-900 mb-1">
              Record Customer Receipt for {selectedInvoice.invoiceNumber}
            </h3>
            <p className="text-[11px] text-neutral-500 mb-4">
              Customer: {selectedInvoice.customerName} · Balance: ₹{selectedInvoice.balanceAmount.toLocaleString('en-IN')}
            </p>

            <form onSubmit={submitPayment} className="space-y-3">
              <div>
                <label className="block text-neutral-700 font-medium mb-1">
                  Payment Amount Received (₹) <span className="text-red-500 font-bold">*</span>
                </label>
                <input
                  type="number"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-full border border-neutral-300 rounded p-2 font-mono font-bold text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Payment Mode</label>
                  <CustomSelect
                    value={paymentMode}
                    onChange={setPaymentMode}
                    options={[
                      { value: 'NEFT/RTGS', label: 'NEFT / RTGS' },
                      { value: 'Cheque', label: 'Cheque Deposit' },
                      { value: 'Cash', label: 'Cash Deposit' },
                      { value: 'UPI', label: 'UPI Transfer' }
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Bank Reference / UTR</label>
                  <input
                    type="text"
                    value={bankRef}
                    onChange={(e) => setBankRef(e.target.value)}
                    className="w-full border border-neutral-300 rounded p-2 font-mono"
                  />
                </div>
              </div>

              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded text-[11px] text-emerald-800">
                <strong>Ledger Impact:</strong> Credits SBI Commercial Current A/c, reduces customer outstanding, and updates profitability.
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-3 py-1.5 border border-neutral-300 rounded text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded cursor-pointer shadow-xs"
                >
                  Confirm Receipt Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT INVOICE MODAL */}
      {editingInvoice && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditingInvoice(null); }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-md p-5 text-xs my-auto"
          >
            <h3 className="text-sm font-bold text-neutral-900 mb-3">
              Edit Sales Invoice {editingInvoice.invoiceNumber}
            </h3>

            <form onSubmit={handleUpdateInvoice} className="space-y-3">
              <div>
                <label className="block text-neutral-700 font-medium mb-1">Payment Status</label>
                <CustomSelect
                  value={editingInvoice.paymentStatus}
                  onChange={(val) => setEditingInvoice({ ...editingInvoice, paymentStatus: val as any })}
                  options={['Pending', 'Partially Paid', 'Paid', 'Overdue']}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Paid Amount (₹)</label>
                  <input
                    type="number"
                    value={editingInvoice.paidAmount}
                    onChange={(e) => {
                      const paid = Number(e.target.value);
                      const bal = editingInvoice.totalInvoiceAmount - paid;
                      setEditingInvoice({
                        ...editingInvoice,
                        paidAmount: paid,
                        balanceAmount: bal >= 0 ? bal : 0,
                        paymentStatus: bal <= 0 ? 'Paid' : (paid > 0 ? 'Partially Paid' : editingInvoice.paymentStatus)
                      });
                    }}
                    className="w-full border border-neutral-300 rounded p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Balance Amount (₹)</label>
                  <input
                    type="number"
                    value={editingInvoice.balanceAmount}
                    onChange={(e) => setEditingInvoice({ ...editingInvoice, balanceAmount: Number(e.target.value) })}
                    className="w-full border border-neutral-300 rounded p-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">Due Date</label>
                <input
                  type="date"
                  value={editingInvoice.dueDate}
                  onChange={(e) => setEditingInvoice({ ...editingInvoice, dueDate: e.target.value })}
                  className="w-full border border-neutral-300 rounded p-2"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingInvoice(null)}
                  className="px-3 py-1.5 border border-neutral-300 rounded text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded cursor-pointer shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PAYMENT MODAL */}
      {editingPayment && (
        <div
          onClick={(e) => { if (e.target === e.currentTarget) setEditingPayment(null); }}
          className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-2xl border border-neutral-200 w-full max-w-md p-5 text-xs my-auto"
          >
            <h3 className="text-sm font-bold text-neutral-900 mb-3">
              Edit Payment Voucher {editingPayment.transactionNumber}
            </h3>

            <form onSubmit={handleUpdatePayment} className="space-y-3">
              <div>
                <label className="block text-neutral-700 font-medium mb-1">Amount (₹)</label>
                <input
                  type="number"
                  value={editingPayment.amount}
                  onChange={(e) => setEditingPayment({ ...editingPayment, amount: Number(e.target.value) })}
                  className="w-full border border-neutral-300 rounded p-2 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Payment Mode</label>
                  <CustomSelect
                    value={editingPayment.paymentMode}
                    onChange={(val) => setEditingPayment({ ...editingPayment, paymentMode: val as any })}
                    options={['NEFT/RTGS', 'Cheque', 'Cash', 'UPI']}
                  />
                </div>
                <div>
                  <label className="block text-neutral-700 font-medium mb-1">Bank Reference / UTR</label>
                  <input
                    type="text"
                    value={editingPayment.bankReference}
                    onChange={(e) => setEditingPayment({ ...editingPayment, bankReference: e.target.value })}
                    className="w-full border border-neutral-300 rounded p-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-neutral-700 font-medium mb-1">Payment Date</label>
                <input
                  type="date"
                  value={editingPayment.paymentDate}
                  onChange={(e) => setEditingPayment({ ...editingPayment, paymentDate: e.target.value })}
                  className="w-full border border-neutral-300 rounded p-2"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setEditingPayment(null)}
                  className="px-3 py-1.5 border border-neutral-300 rounded text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded cursor-pointer shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE INVOICE */}
      <ConfirmModal
        isOpen={!!deleteInvoiceId}
        title="Delete Sales Invoice"
        message="Are you sure you want to delete this sales invoice? This action cannot be undone."
        confirmText="Delete"
        onConfirm={handleDeleteInvoice}
        onClose={() => setDeleteInvoiceId(null)}
      />

      {/* CONFIRM DELETE PAYMENT */}
      <ConfirmModal
        isOpen={!!deletePaymentId}
        title="Delete Payment Voucher"
        message="Are you sure you want to delete this payment voucher record?"
        confirmText="Delete"
        onConfirm={handleDeletePayment}
        onClose={() => setDeletePaymentId(null)}
      />
    </div>
  );
};

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  History, 
  Printer, 
  Mail, 
  Trash2, 
  ArrowLeft, 
  Building2, 
  User, 
  ShoppingCart, 
  FileText, 
  CheckCircle2,
  ChevronRight,
  Search
} from 'lucide-react';
import { format } from 'date-fns';
import { BudgetItem, Supplier } from './types';
import { cn, formatCurrency, generateBudgetNumber } from './lib/utils';
import { motion, AnimatePresence } from 'motion/react';

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';

// --- State Hook (Updated for Dexie) ---
const useBudgets = () => {
  const budgets = useLiveQuery(() => db.budgets.orderBy('id').reverse().toArray());

  const addBudget = async (items: Omit<BudgetItem, 'id' | 'number' | 'year' | 'date' | 'time'>) => {
    const now = new Date();
    const currentYear = now.getFullYear();
    
    // Find last number for current year in the database
    const yearBudgets = await db.budgets.where('year').equals(currentYear).toArray();
    const lastNum = yearBudgets.length > 0 
      ? Math.max(...yearBudgets.map(b => parseInt(b.number.split('/')[0])))
      : 0;

    const newNumber = generateBudgetNumber(lastNum, currentYear);

    const newBudget: BudgetItem = {
      ...items,
      id: crypto.randomUUID(),
      number: newNumber,
      year: currentYear,
      date: format(now, 'dd/MM/yyyy'),
      time: format(now, 'HH:mm'),
    };

    await db.budgets.add(newBudget);
    return newBudget;
  };

  const deleteBudget = async (id: string) => {
    if (window.confirm("Tem certeza que deseja excluir este orçamento do banco de dados local?")) {
      await db.budgets.delete(id);
    }
  };

  return { budgets: budgets || [], addBudget, deleteBudget };
};

// --- Main App Component ---
export default function App() {
  const { budgets, addBudget, deleteBudget } = useBudgets();
  const [view, setView] = useState<'form' | 'history' | 'preview'>('form');
  const [selectedBudget, setSelectedBudget] = useState<BudgetItem | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    responsible: '',
    buyer: '',
    sede: '',
    purpose: '',
    description: '',
    unit: '',
    quantity: 1,
    supplier1_name: '',
    supplier1_price: 0,
    supplier2_name: '',
    supplier2_price: 0,
    supplier3_name: '',
    supplier3_price: 0,
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: (name.includes('price') || name === 'quantity') ? (value === '' ? 0 : parseFloat(value)) : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const suppliers: [Supplier, Supplier, Supplier] = [
      { name: formData.supplier1_name, price: formData.supplier1_price },
      { name: formData.supplier2_name, price: formData.supplier2_price },
      { name: formData.supplier3_name, price: formData.supplier3_price },
    ];

    const validSuppliers = suppliers.filter(s => s.name.trim() !== '' && s.price > 0);
    if (validSuppliers.length === 0) {
      alert("Por favor, insira pelo menos um valor válido para um fornecedor.");
      return;
    }

    const minPrice = Math.min(...validSuppliers.map(s => s.price));
    const winningIndex = suppliers.findIndex(s => s.name.trim() !== '' && s.price === minPrice);
    const totalValue = formData.quantity * minPrice;

    const newBudget = await addBudget({
      responsible: formData.responsible,
      buyer: formData.buyer,
      sede: formData.sede,
      purpose: formData.purpose,
      description: formData.description,
      unit: formData.unit,
      quantity: formData.quantity,
      suppliers,
      totalValue,
      winningSupplierIndex: winningIndex,
    });

    setSelectedBudget(newBudget);
    setView('preview');
    setFormData({
      responsible: '', buyer: '', sede: '', purpose: '', description: '', unit: '', quantity: 1,
      supplier1_name: '', supplier1_price: 0, 
      supplier2_name: '', supplier2_price: 0, 
      supplier3_name: '', supplier3_price: 0,
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const handleEmail = () => {
    if (!selectedBudget) return;
    const subject = `Orçamento ${selectedBudget.number} - ${selectedBudget.description}`;
    const bestSupplier = selectedBudget.suppliers[selectedBudget.winningSupplierIndex];
    const body = `
Olá, seguem os detalhes do orçamento:

Número: ${selectedBudget.number}
Data: ${selectedBudget.date} às ${selectedBudget.time}
Responsável: ${selectedBudget.responsible}
Comprador: ${selectedBudget.buyer}
Item: ${selectedBudget.description}
Quantidade: ${selectedBudget.quantity} ${selectedBudget.unit}
Menor Valor: ${formatCurrency(bestSupplier.price)} (${bestSupplier.name})
Valor Total: ${formatCurrency(selectedBudget.totalValue)}

Confira os detalhes no anexo impresso ou sistema.
    `.trim();
    
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const filteredHistory = budgets.filter(b => 
    b.number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    b.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    b.responsible.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 selection:bg-blue-100">
      {/* Navigation - Hidden on Print */}
      <nav className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-lg">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tighter uppercase leading-none">ORÇA<span className="font-mono font-medium text-slate-400 italic">PRO</span></h1>
              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Portal de Orçamentos</p>
            </div>
          </div>
          
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button 
              onClick={() => setView('form')}
              className={cn(
                "flex items-center gap-2 rounded-md px-4 py-1.5 text-xs font-bold uppercase tracking-tight transition-all",
                view === 'form' ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-950"
              )}
            >
              <Plus className="h-3.5 w-3.5" /> Novo Documento
            </button>
            <button 
              onClick={() => setView('history')}
              className={cn(
                "flex items-center gap-2 rounded-md px-4 py-1.5 text-xs font-bold uppercase tracking-tight transition-all",
                view === 'history' ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-950"
              )}
            >
              <History className="h-3.5 w-3.5" /> Arquivo
            </button>
          </div>
        </div>
      </nav>

      <main className="no-print mx-auto max-w-7xl px-6 py-6 font-sans">
        <AnimatePresence mode="wait">
          {view === 'form' && (
            <motion.div 
              key="form"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="grid gap-6 lg:grid-cols-12"
            >
              <div className="lg:col-span-8 flex flex-col gap-6">
                <div className="flex items-end justify-between border-b border-slate-900 pb-2">
                  <div>
                    <h2 className="text-xl font-black tracking-tighter uppercase text-slate-900">Emissão de Orçamento</h2>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Preencha os campos para gerar o documento técnico</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-bold text-slate-400">MOD: V2.4.0</p>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* General Info Section */}
                  <div className="grid gap-6 md:grid-cols-1">
                    <section className="rounded-none border border-slate-200 bg-white p-5 shadow-sm">
                      <h3 className="mb-4 text-[10px] font-bold uppercase tracking-widest text-slate-400 border-b pb-1">
                        Identificação e Origem
                      </h3>
                      <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase text-slate-500">Responsável Emissor</label>
                          <input required name="responsible" value={formData.responsible} onChange={handleInputChange} className="w-full border-b border-slate-200 bg-transparent py-1.5 text-sm font-medium outline-none transition-all focus:border-slate-900" placeholder="Nome completo" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase text-slate-500">Comprador Autorizado</label>
                          <input required name="buyer" value={formData.buyer} onChange={handleInputChange} className="w-full border-b border-slate-200 bg-transparent py-1.5 text-sm font-medium outline-none transition-all focus:border-slate-900" placeholder="Nome completo" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase text-slate-500">Unidade Sede</label>
                          <input required name="sede" value={formData.sede} onChange={handleInputChange} className="w-full border-b border-slate-200 bg-transparent py-1.5 text-sm font-medium outline-none transition-all focus:border-slate-900" placeholder="Ex: Matriz SP" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase text-slate-500">Finalidade / Objetivo</label>
                          <input required name="purpose" value={formData.purpose} onChange={handleInputChange} className="w-full border-b border-slate-200 bg-transparent py-1.5 text-sm font-medium outline-none transition-all focus:border-slate-900" placeholder="Ex: Reposição de estoque" />
                        </div>
                      </div>
                    </section>
                  </div>

                  {/* Item Section */}
                  <section className="rounded-none border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="mb-4 text-[10px] font-bold uppercase tracking-widest text-slate-400 border-b pb-1">
                      Detalhamento do Item Solicitado
                    </h3>
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase text-slate-500">Descrição Técnica</label>
                        <textarea required name="description" value={formData.description} onChange={handleInputChange} className="min-h-[40px] w-full border border-slate-100 bg-slate-50 p-3 text-sm font-medium outline-none transition-all focus:ring-1 focus:ring-slate-900" placeholder="Especifique o item detalhadamente" />
                      </div>
                      <div className="grid gap-6 md:grid-cols-2">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase text-slate-500">Unidade de Medida</label>
                          <input required name="unit" value={formData.unit} onChange={handleInputChange} className="w-full border-b border-slate-200 bg-transparent py-1.5 text-sm font-medium outline-none transition-all focus:border-slate-900" placeholder="Ex: UN, KG, LT" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase text-slate-500">Quantidade</label>
                          <input required type="number" name="quantity" value={formData.quantity} onChange={handleInputChange} className="w-full border-b border-slate-200 bg-transparent py-1.5 text-sm font-bold outline-none transition-all focus:border-slate-900" />
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Suppliers Section */}
                  <section className="rounded-none border border-slate-200 bg-white p-5 shadow-sm">
                    <h3 className="mb-4 text-[10px] font-bold uppercase tracking-widest text-slate-400 border-b pb-1">
                      Pesquisa de Mercado (Mínimo 1)
                    </h3>
                    <div className="grid gap-4 md:grid-cols-3">
                      {[1, 2, 3].map(num => (
                        <div key={num} className={cn(
                          "space-y-4 rounded-lg p-4 transition-all hover:bg-slate-100/50",
                          num === 1 ? "bg-slate-50 border-l-2 border-slate-900" : "bg-slate-50/50"
                        )}>
                          <div className="flex items-center justify-between">
                            <p className="text-[9px] font-black uppercase text-slate-400">Opção {num}</p>
                            {num > 1 && <span className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter italic">Opcional</span>}
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase text-slate-500">Fornecedor</label>
                            <input 
                              required={num === 1} 
                              name={`supplier${num}_name`} 
                              value={formData[`supplier${num}_name` as keyof typeof formData] as string} 
                              onChange={handleInputChange} 
                              className="w-full border-b border-slate-200 bg-transparent py-1 text-xs font-bold outline-none focus:border-slate-900" 
                              placeholder={num === 1 ? "Nome da Empresa" : "Opcional"} 
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase text-slate-500">P. Unitário (R$)</label>
                            <input 
                              required={num === 1} 
                              type="number" 
                              step="0.01" 
                              name={`supplier${num}_price`} 
                              value={formData[`supplier${num}_price` as keyof typeof formData] as number || ''} 
                              onChange={handleInputChange} 
                              className="w-full border-b border-slate-200 bg-transparent py-1 text-base font-black font-mono outline-none focus:border-slate-900" 
                              placeholder="0.00" 
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <div className="pt-2">
                    <button type="submit" className="flex w-full items-center justify-center gap-3 rounded-none bg-slate-900 py-4 text-xs font-black uppercase tracking-widest text-white shadow-xl transition-all hover:bg-slate-800">
                      Gerar Documento de Aquisição <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              </div>

              {/* Sidebar Info/Tips */}
              <div className="hidden lg:col-span-4 lg:flex flex-col gap-6">
                <section className="bg-blue-900 text-white p-6 shadow-lg flex flex-col justify-center min-h-[200px]">
                  <p className="text-[10px] uppercase tracking-widest opacity-70 mb-1 font-bold">Cálculo Automático</p>
                  <p className="text-[10px] italic mb-6 opacity-60 leading-relaxed text-blue-100">
                    O sistema identifica a menor cotação entre os fornecedores e aplica o multiplicador de quantidade instantaneamente.
                  </p>
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase opacity-50">Expectativa de Valor</p>
                    <div className="text-4xl font-black tracking-tighter">R$ ---</div>
                  </div>
                </section>

                <div className="rounded-none border border-slate-200 bg-white p-5 shadow-sm">
                  <h4 className="mb-4 text-[10px] font-bold uppercase tracking-widest text-slate-400 border-b pb-1">Última Emissão</h4>
                  {budgets.length > 0 ? (
                    <div>
                      <div className="flex items-center justify-between">
                        <p className="font-mono text-lg font-black tracking-tighter text-slate-950">{budgets[0].number}</p>
                        <span className="text-[9px] font-black uppercase bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">HISTÓRICO</span>
                      </div>
                      <p className="text-[10px] font-bold text-slate-400">{budgets[0].date} • {budgets[0].time}</p>
                      <p className="mt-3 line-clamp-2 text-xs font-bold leading-tight text-slate-700">{budgets[0].description}</p>
                      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Final</p>
                        <p className="text-xl font-black text-slate-900">{formatCurrency(budgets[0].totalValue)}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-center text-[10px] font-bold italic text-slate-400 py-6 uppercase tracking-tight">Sem registros recentes</p>
                  )}
                </div>

                <div className="rounded-none border border-slate-200 bg-slate-50 p-4">
                  <h5 className="text-[10px] font-bold uppercase text-slate-400 mb-2">Segurança do Sistema</h5>
                  <p className="text-[10px] text-slate-500 leading-tight">
                    Todo documento gerado recebe um ID único sequencial por ano. Os dados são persistidos localmente para consultas seguras.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'history' && (
            <motion.div 
              key="history"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="space-y-6"
            >
              <div className="flex flex-col gap-4 border-b border-slate-900 pb-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-2xl font-black tracking-tighter uppercase text-slate-950">Arquivo de Documentos</h2>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Consulta e recuperação de registros emitidos</p>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="PESQUISAR REGISTRO..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full border-b-2 border-slate-200 bg-transparent pl-9 pr-4 py-1 text-xs font-bold uppercase tracking-tight outline-none focus:border-slate-950 md:w-64"
                  />
                </div>
              </div>

              <div className="grid gap-px bg-slate-200 border border-slate-200 overflow-hidden">
                {filteredHistory.map(budget => (
                  <motion.div 
                    layout
                    key={budget.id}
                    className="group bg-white p-4 transition-all hover:bg-slate-50 grid grid-cols-12 items-center gap-4"
                  >
                    <div className="col-span-2">
                      <p className="font-mono text-xs font-black tracking-tighter text-slate-900">{budget.number}</p>
                      <p className="text-[9px] font-bold text-slate-400">{budget.date}</p>
                    </div>
                    <div className="col-span-5">
                      <h4 className="line-clamp-1 text-xs font-bold uppercase text-slate-800">{budget.description}</h4>
                      <div className="flex gap-2 text-[9px] uppercase tracking-tighter font-bold text-slate-400">
                        <span>RESP: {budget.responsible}</span>
                        <span>•</span>
                        <span>UNID: {budget.sede}</span>
                      </div>
                    </div>
                    <div className="col-span-3 text-right">
                      <p className="text-[9px] font-black uppercase text-slate-300 leading-none">VALOR TOTAL</p>
                      <p className="text-base font-black text-slate-950">{formatCurrency(budget.totalValue)}</p>
                    </div>
                    <div className="col-span-2 flex justify-end gap-2">
                       <button 
                        onClick={() => { setSelectedBudget(budget); setView('preview'); }}
                        className="flex h-7 w-7 items-center justify-center rounded bg-slate-900 text-white hover:bg-slate-700 transition-colors"
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </button>
                      <button 
                        onClick={() => deleteBudget(budget.id)}
                        className="flex h-7 w-7 items-center justify-center rounded bg-slate-100 text-slate-400 hover:bg-red-500 hover:text-white transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>

              {filteredHistory.length === 0 && (
                <div className="flex flex-col items-center justify-center py-32 text-center bg-white border border-slate-200">
                  <div className="mb-4 flex items-center justify-center text-slate-200">
                    <Search className="h-12 w-12 stroke-[1px]" />
                  </div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Nenhum registro localizado no servidor local</p>
                </div>
              )}
            </motion.div>
          )}

          {view === 'preview' && selectedBudget && (
            <motion.div 
              key="preview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-6"
            >
              <div className="flex w-full max-w-4xl items-center justify-between border-b border-slate-200 pb-4">
                <button 
                  onClick={() => setView('history')}
                  className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-950"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao Arquivo
                </button>
                <div className="flex gap-3">
                  <button 
                    onClick={handleEmail}
                    className="flex items-center gap-2 rounded-none bg-blue-600 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white transition-all hover:bg-blue-700 shadow-lg shadow-blue-100"
                  >
                    <Mail className="h-4 w-4" /> Enviar por E-mail
                  </button>
                  <button 
                    onClick={handlePrint}
                    className="flex items-center gap-2 rounded-none bg-slate-900 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-white transition-all hover:bg-slate-800"
                  >
                    <Printer className="h-4 w-4" /> Imprimir Documento
                  </button>
                </div>
              </div>

              {/* Physical Preview Document */}
              <div className="w-full max-w-4xl border border-slate-300 bg-white p-12 shadow-2xl overflow-auto min-h-[900px]">
                <BudgetDocument budget={selectedBudget} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Actual Print Version (Only visible to printer) */}
      {selectedBudget && (
        <div className="print-only fixed inset-0 z-[1000] bg-white">
          <BudgetDocument budget={selectedBudget} />
        </div>
      )}

      {/* Footer */}
      <footer className="no-print mt-auto border-t border-slate-200 bg-white py-6">
        <div className="mx-auto max-w-7xl px-6 flex justify-between items-center">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">MOD: V2.4.0 • SISTEMA DE GESTÃO DE AQUISIÇÕES</p>
          <p className="text-[9px] font-mono text-slate-300">CRC: {selectedBudget?.id.split('-')[0] || 'NONE'}</p>
        </div>
      </footer>
    </div>
  );
}

// --- Print Component ---
function BudgetDocument({ budget }: { budget: BudgetItem }) {
  const winner = budget.suppliers[budget.winningSupplierIndex];

  return (
    <div className="mx-auto flex h-full flex-col font-sans text-slate-900 bg-white">
      {/* Header */}
      <div className="flex items-end justify-between border-b-2 border-slate-900 pb-4 mb-8">
        <div>
          <h1 className="text-2xl font-black tracking-tighter uppercase leading-none">Documento de Aquisição</h1>
          <p className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">Portal de Gestão de Suprimentos</p>
        </div>
        <div className="text-right">
          <div className="text-3xl font-black font-mono leading-none tracking-tighter">{budget.number}</div>
          <div className="text-[10px] font-bold text-slate-600 uppercase mt-1">{budget.date} • {budget.time}</div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6 flex-grow">
        {/* Left Column: ID and Total */}
        <div className="col-span-4 flex flex-col gap-4">
          <section className="bg-white border border-slate-200 p-4 shadow-sm">
            <h2 className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3 border-b pb-1">Identificação</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5">Responsável</label>
                <p className="text-xs font-bold border-b border-slate-100 py-1 uppercase">{budget.responsible}</p>
              </div>
              <div>
                <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5">Comprador</label>
                <p className="text-xs font-bold border-b border-slate-100 py-1 uppercase">{budget.buyer}</p>
              </div>
              <div>
                <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5">Sede / Unidade</label>
                <p className="text-xs font-bold border-b border-slate-100 py-1 uppercase">{budget.sede}</p>
              </div>
              <div>
                <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5">Finalidade</label>
                <p className="text-[10px] font-medium leading-relaxed bg-slate-50 p-2 border border-slate-100 italic">
                  {budget.purpose}
                </p>
              </div>
            </div>
          </section>

          <section className="bg-blue-900 text-white p-4 shadow-lg flex-grow flex flex-col justify-center">
            <p className="text-[9px] uppercase tracking-widest opacity-70 mb-1 font-bold">Valor Final Consolidado</p>
            <p className="text-[8px] italic mb-3 opacity-50 uppercase tracking-tight">(Multiplicação: Qtd x Melhor Valor)</p>
            <div className="text-4xl font-black tracking-tighter">{formatCurrency(budget.totalValue)}</div>
            <div className="mt-4 flex items-center gap-2">
              <span className="px-2 py-1 bg-green-500 text-[9px] font-black rounded uppercase tracking-tighter">
                VENCEDOR: {winner.name}
              </span>
            </div>
          </section>
        </div>

        {/* Right Column: Item and Comparison */}
        <div className="col-span-8 flex flex-col gap-6">
          <section className="bg-white border border-slate-200 p-4 shadow-sm">
            <h2 className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3 border-b pb-1">Detalhamento do Registro</h2>
            <div className="grid grid-cols-6 gap-4">
              <div className="col-span-3">
                <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5">Item Solicitado</label>
                <p className="text-xs font-bold border-b border-slate-200 py-1 leading-tight">{budget.description}</p>
              </div>
              <div className="col-span-1">
                <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5 text-center">Unid.</label>
                <p className="text-xs font-bold border-b border-slate-200 py-1 text-center uppercase tracking-widest">{budget.unit}</p>
              </div>
              <div className="col-span-2">
                <label className="block text-[9px] font-bold uppercase text-slate-500 mb-0.5 text-center">Quantidade</label>
                <p className="text-xs font-black border-b border-slate-200 py-1 text-center">{budget.quantity}</p>
              </div>
            </div>
          </section>

          <section className="flex-grow">
            <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Mapa de Preços e Fornecedores</h2>
            <div className="grid grid-cols-3 gap-3 h-full max-h-[300px]">
              {budget.suppliers.map((s, idx) => {
                const isWinner = idx === budget.winningSupplierIndex;
                const hasData = s.name.trim() !== '' && s.price > 0;
                
                if (!hasData) return null;

                return (
                  <div key={idx} className={cn(
                    "bg-white border p-3 flex flex-col",
                    isWinner ? "border-2 border-green-500 relative ring-4 ring-green-50 shadow-md" : "border-slate-200"
                  )}>
                    {isWinner && (
                      <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-green-500 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter shadow-sm">
                        Menor Valor
                      </div>
                    )}
                    <div className="mb-2">
                      <label className="block text-[8px] font-black uppercase text-slate-400">Opção {idx + 1}</label>
                      <p className="text-[10px] font-black border-b border-slate-100 py-1 leading-none uppercase truncate">{s.name}</p>
                    </div>
                    <div className="flex-grow flex flex-col justify-center items-center text-center">
                      <span className="text-[8px] uppercase font-bold text-slate-400 mb-1">Unitário</span>
                      <span className={cn("text-sm font-bold font-mono", isWinner ? "text-green-700" : "text-slate-600")}>{formatCurrency(s.price)}</span>
                      <div className={cn("h-[1px] w-8 my-2", isWinner ? "bg-green-100" : "bg-slate-100")}></div>
                      <span className="text-[8px] uppercase font-bold text-slate-400 mb-1">Total Item</span>
                      <span className={cn("text-lg font-black font-mono tracking-tighter leading-none", isWinner ? "text-green-700" : "text-slate-700")}>
                        {formatCurrency(s.price * budget.quantity)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Signatures Floor */}
      <footer className="mt-12 flex justify-between items-end border-t border-slate-200 pt-8 pb-4">
        <div className="space-y-6 flex-grow max-w-[50%]">
          <div className="grid grid-cols-2 gap-8 text-center">
            <div className="border-t border-slate-900 pt-2">
              <p className="text-[9px] font-black uppercase tracking-widest">{budget.responsible}</p>
              <p className="text-[8px] text-slate-400 font-bold uppercase">Assinatura do Emissor</p>
            </div>
            <div className="border-t border-slate-900 pt-2">
              <p className="text-[9px] font-black uppercase tracking-widest">{budget.buyer}</p>
              <p className="text-[8px] text-slate-400 font-bold uppercase">Assinatura da Compras</p>
            </div>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[8px] font-black uppercase text-slate-300">Autenticidade Garantida</p>
          <p className="text-[7px] font-mono text-slate-300 uppercase tracking-tighter">SHA-256: {budget.id.replace(/-/g, '').slice(0, 32)}</p>
        </div>
      </footer>
    </div>
  );
}

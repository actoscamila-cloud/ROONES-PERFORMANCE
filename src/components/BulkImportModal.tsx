import React, { useState } from 'react';
import { X, UploadCloud, FileText, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import api from '../services/api';
import { toast } from 'sonner';
import { Objection } from '../types';

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportSuccess: (importedCount: number) => void;
}

const SAMPLE_CSV = `Gatilho,Motivo Oculto,Visão do Especialista,Rapport,Consultiva,Autoridade,Resposta Geral
"Tá muito caro","Insegurança sobre o retorno financeiro","Nunca dê desconto sem reduzir escopo","Super entendo sua cautela com o investimento","Qual benefício mais te encantou no protocolo?","Nossos insumos possuem certificação médica premium","Entendo perfeitamente, vamos analisar as condições que melhor se encaixam"`;

const SAMPLE_JSON = `[
  {
    "trigger": "Tá muito caro",
    "reason": "Insegurança sobre o retorno financeiro",
    "expertView": "Nunca dê desconto sem reduzir escopo",
    "rapportResponse": "Super entendo sua cautela com o investimento...",
    "consultativeResponse": "Qual benefício mais te encantou no protocolo?",
    "authorityResponse": "Nossos insumos possuem certificação médica premium...",
    "response": "Entendo perfeitamente, vamos analisar as melhores condições."
  }
]`;

const BulkImportModal: React.FC<BulkImportModalProps> = ({ isOpen, onClose, onImportSuccess }) => {
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeFormat, setActiveFormat] = useState<'json' | 'csv'>('json');

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setInputText(content);
      if (file.name.endsWith('.csv')) {
        setActiveFormat('csv');
      } else {
        setActiveFormat('json');
      }
      toast.success(`Arquivo ${file.name} carregado com sucesso!`);
    };
    reader.readAsText(file);
  };

  const parseCsvToObjections = (csv: string): Partial<Objection>[] => {
    const lines = csv.trim().split('\n');
    if (lines.length <= 1) return [];

    const results: Partial<Objection>[] = [];
    // Skip header line
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // Simple CSV regex for quotes and commas
      const pattern = /(?:^|,)(?:"([^"]*)"|([^,]*))/g;
      const cells: string[] = [];
      let match;
      while ((match = pattern.exec(line)) !== null) {
        cells.push((match[1] || match[2] || '').trim());
      }

      if (cells.length >= 2 && cells[0]) {
        results.push({
          trigger: cells[0],
          reason: cells[1] || '',
          expertView: cells[2] || '',
          rapportResponse: cells[3] || '',
          consultativeResponse: cells[4] || '',
          authorityResponse: cells[5] || '',
          response: cells[6] || cells[3] || cells[0]
        });
      }
    }
    return results;
  };

  const handleImport = async () => {
    if (!inputText.trim()) {
      toast.error('Insira os dados em JSON ou CSV antes de importar.');
      return;
    }

    setIsProcessing(true);
    let itemsToImport: any[] = [];

    try {
      if (activeFormat === 'json') {
        const parsed = JSON.parse(inputText);
        if (Array.isArray(parsed)) {
          itemsToImport = parsed;
        } else if (parsed && typeof parsed === 'object') {
          itemsToImport = [parsed];
        }
      } else {
        itemsToImport = parseCsvToObjections(inputText);
      }

      if (itemsToImport.length === 0) {
        toast.error('Nenhuma objeção válida identificada para importação.');
        setIsProcessing(false);
        return;
      }

      const res = await api.post('/objections/bulk-import', { objections: itemsToImport });
      toast.success(res.data.message || `${res.data.count} objeções importadas com sucesso!`);
      onImportSuccess(res.data.count);
      onClose();
    } catch (err: any) {
      console.error('Import error:', err);
      toast.error(err.response?.data?.message || 'Erro ao processar dados. Verifique a sintaxe.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-vertus-card border border-vertus-gray rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-vertus-gray flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-vertus-gold/15 text-vertus-gold border border-vertus-gold/30 flex items-center justify-center">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-vertus-white">
                Importação em Lote de Objeções
              </h3>
              <p className="text-xs text-vertus-white/50">
                Cadastre dezenas de scripts e respostas simultaneamente via JSON ou CSV
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-vertus-white/40 hover:text-vertus-white hover:bg-vertus-gray transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 custom-scrollbar flex-1">
          {/* Format Selector & Upload Button */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-vertus-bg p-1 rounded-xl border border-vertus-gray">
              <button
                type="button"
                onClick={() => setActiveFormat('json')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeFormat === 'json'
                    ? 'bg-vertus-gold text-vertus-bg font-bold shadow-sm'
                    : 'text-vertus-white/60 hover:text-vertus-white'
                }`}
              >
                Formato JSON
              </button>
              <button
                type="button"
                onClick={() => setActiveFormat('csv')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeFormat === 'csv'
                    ? 'bg-vertus-gold text-vertus-bg font-bold shadow-sm'
                    : 'text-vertus-white/60 hover:text-vertus-white'
                }`}
              >
                Formato CSV
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setInputText(activeFormat === 'json' ? SAMPLE_JSON : SAMPLE_CSV)}
                className="text-xs text-vertus-gold hover:underline py-1.5 px-2"
              >
                Carregar Exemplo
              </button>

              <label className="cursor-pointer px-3 py-1.5 rounded-xl bg-vertus-gray hover:bg-vertus-white/10 text-vertus-white/80 text-xs font-semibold flex items-center gap-1.5 border border-vertus-gray transition-colors">
                <FileText className="w-3.5 h-3.5 text-vertus-gold" />
                <span>Escolher Arquivo</span>
                <input
                  type="file"
                  accept=".json,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Text Area */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-vertus-white/60 uppercase tracking-wider">
              Cole ou edite o conteúdo {activeFormat.toUpperCase()} aqui:
            </label>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              rows={10}
              placeholder={activeFormat === 'json' ? SAMPLE_JSON : SAMPLE_CSV}
              className="w-full bg-vertus-bg border border-vertus-gray focus:border-vertus-gold/50 rounded-xl p-3.5 font-mono text-xs leading-relaxed outline-none text-vertus-white resize-none custom-scrollbar"
            />
          </div>

          {/* Helper notes */}
          <div className="bg-vertus-gold/5 border border-vertus-gold/20 rounded-xl p-3 text-[11px] text-vertus-white/70 space-y-1">
            <strong className="text-vertus-gold block font-semibold">Campos suportados pela Metodologia Vertus:</strong>
            <p>
              <code>trigger</code> (Gatilho Verbal), <code>reason</code> (Motivo Oculto), <code>expertView</code> (Visão Especialista), <code>rapportResponse</code> (Rapport), <code>consultativeResponse</code> (Consultiva), <code>authorityResponse</code> (Autoridade), <code>response</code> (Geral).
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 sm:p-6 border-t border-vertus-gray flex items-center justify-end gap-3 bg-vertus-card">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-vertus-white/60 hover:text-vertus-white transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={isProcessing || !inputText.trim()}
            className="gold-gradient text-vertus-bg px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer shadow-md"
          >
            <UploadCloud className="w-4 h-4" />
            {isProcessing ? 'Importando...' : 'Confirmar Importação'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default BulkImportModal;

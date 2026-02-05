import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Vote, Users } from 'lucide-react';
import Papa from 'papaparse';
import Participacion from './components/Participacion';

const CORPORATE_COLOR = '#01f3b3';
const CORPORATE_DARK = '#00d9a0';

// Normalizar textos
const normalizeStr = (str) =>
  String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

// Componente Card para tema claro
const GlassCard = ({ children, className = '', title, icon: Icon, glow = false }) => (
  <div
    className={`relative overflow-hidden rounded-3xl border border-slate-200 bg-white ${className}`}
    style={{
      boxShadow: glow
        ? `0 4px 24px rgba(1, 243, 179, 0.15), 0 1px 3px rgba(0,0,0,0.08)`
        : '0 4px 24px rgba(0, 0, 0, 0.06), 0 1px 3px rgba(0,0,0,0.08)',
    }}
  >
    {/* Acento decorativo */}
    <div
      className="absolute top-0 left-0 right-0 h-1 rounded-t-3xl"
      style={{ background: `linear-gradient(90deg, ${CORPORATE_COLOR} 0%, ${CORPORATE_DARK} 100%)` }}
    />

    {title && (
      <div className="px-4 py-3 border-b border-slate-100">
        <div className="flex items-center justify-center gap-2">
          {Icon && (
            <div
              className="p-2 rounded-lg"
              style={{
                background: `linear-gradient(135deg, ${CORPORATE_COLOR}22 0%, ${CORPORATE_COLOR}11 100%)`,
              }}
            >
              <Icon className="w-4 h-4" style={{ color: CORPORATE_DARK }} />
            </div>
          )}
          <h2 className="text-lg font-bold text-slate-800">{title}</h2>
        </div>
      </div>
    )}
    <div className="p-4 relative z-10">{children}</div>
  </div>
);

const App = () => {
  const [participacionData, setParticipacionData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dataReady, setDataReady] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const loadIdRef = useRef(0);

  // URL de Google Sheets
  const PARTICIPACION_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRZMjykDggme0HIzUK4C3zzI795JBg1JxVPXxvpNCK5bK39Q6S9qqKcpPuAbYRXi9pPYADuM-3Q2Qsk/pub?gid=1075967663&single=true&output=csv';

  const fetchWithNoCache = async (url) => {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    const uuid = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    const noCacheUrl = `${url}&_t=${timestamp}&_r=${random}&_uuid=${uuid}&cachebust=${timestamp}`;

    const response = await fetch(noCacheUrl, {
      cache: 'reload',
      credentials: 'omit',
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
  };

  const parseCSV = (text) => new Promise((resolve, reject) => {
    Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => resolve(results.data),
      error: (error) => reject(error),
    });
  });

  const processParticipacion = (data) => data
    .filter((row) => row.territorio)
    .map((row) => {
      const territorio = (row.territorio || '').trim();
      const isAragon = normalizeStr(territorio) === 'aragon';
      const participacionStr = String(row.participacion || '0').replace('%', '').replace(',', '.').trim();
      const participacionNum = parseFloat(participacionStr);
      return {
        hora_minuto: row.hora || '',
        ambito: isAragon ? 'Comunidad' : 'Provincia',
        nombre_ambito: territorio,
        mesas_totales: parseInt(String(row.mesas).replace(/\./g, '')) || 0,
        censo_total: parseInt(String(row.censo).replace(/\./g, '')) || 0,
        participacion: isNaN(participacionNum) ? 0 : participacionNum,
      };
    });

  const loadAllData = useCallback(async (isRefresh = false) => {
    const currentLoadId = ++loadIdRef.current;

    if (isRefresh) setIsRefreshing(true);
    else { setIsLoading(true); setDataReady(false); }

    try {
      const participacionText = await fetchWithNoCache(PARTICIPACION_URL);

      if (currentLoadId !== loadIdRef.current) return;

      const participacionRaw = await parseCSV(participacionText);

      if (currentLoadId !== loadIdRef.current) return;

      setParticipacionData(processParticipacion(participacionRaw));
      setDataReady(true);
    } catch (error) {
      console.error('Error cargando datos:', error);
    } finally {
      if (currentLoadId === loadIdRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    // Cargar datos inmediatamente al montar el componente
    loadAllData(false);

    // Actualizar automaticamente cada 5 minutos
    const interval = setInterval(() => loadAllData(true), 300000);

    // Recargar datos cuando la pagina vuelve a ser visible (cambio de pestana)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadAllData(true);
      }
    };

    // Recargar datos cuando la pagina recupera el foco
    const handleFocus = () => {
      loadAllData(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadAllData]);

  // Pantalla de carga
  if (isLoading && !dataReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center overflow-hidden">
        {/* Fondo animado */}
        <div className="absolute inset-0">
          <div
            className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full blur-3xl animate-pulse"
            style={{ background: `${CORPORATE_COLOR}20` }}
          />
          <div
            className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full blur-3xl animate-pulse"
            style={{ background: `${CORPORATE_COLOR}10`, animationDelay: '1s' }}
          />
        </div>

        <div className="relative z-10 text-center">
          <div className="relative w-32 h-32 mx-auto mb-8">
            {/* Anillos giratorios */}
            <div
              className="absolute inset-0 rounded-full animate-spin"
              style={{
                border: `3px solid ${CORPORATE_COLOR}`,
                borderTopColor: CORPORATE_DARK,
                animationDuration: '1s'
              }}
            />
            <div
              className="absolute inset-4 rounded-full animate-spin"
              style={{
                border: `3px solid ${CORPORATE_COLOR}44`,
                borderTopColor: CORPORATE_COLOR,
                animationDuration: '1.5s',
                animationDirection: 'reverse'
              }}
            />
            <div
              className="absolute inset-8 rounded-full animate-spin"
              style={{
                border: `3px solid ${CORPORATE_COLOR}22`,
                borderTopColor: CORPORATE_COLOR,
                animationDuration: '2s'
              }}
            />
            {/* Centro con icono */}
            <div className="absolute inset-0 flex items-center justify-center">
              <Vote className="w-10 h-10" style={{ color: CORPORATE_DARK }} />
            </div>
          </div>

          <h2 className="text-3xl font-black text-slate-800 mb-2">Elecciones Aragón</h2>
          <p className="text-slate-500">Cargando datos electorales...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-slate-800 overflow-hidden">
      {/* Contenido principal */}
      <main className="relative z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Participacion Electoral */}
        <GlassCard title="Participación en las elecciones de Aragón 2026" icon={Users}>
          <Participacion participacionData={participacionData} />
        </GlassCard>
      </main>
    </div>
  );
};

export default App;

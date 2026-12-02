/**
 * Switch L2, VLAN (IEEE 802.1Q), Router L3, Default Gateway & Hierarchical Addressing View
 * Interactive simulator explaining MAC switching, VLAN tagging/isolation, inter-VLAN routing,
 * default gateway ARP decision, and CIDR hierarchical addressing (Longest Prefix Match).
 */

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNetworkStore } from '../store/stateManager';
import { useErrorManager } from '../errors/errorManager';
import {
  VLAN_DEFINITIONS,
  SWITCH_MAC_TABLE,
  ROUTER_TABLE,
  getRoutingScenarioSteps,
  analyzeHierarchicalIp,
  findLongestPrefixMatch,
} from '../utils/routingVlanEngine';
import { RoutingScenarioId } from '../types/network';

export const RoutingVlanView: React.FC = () => {
  const { state, dispatch } = useNetworkStore();
  const { notify } = useErrorManager();
  const {
    routingScenario,
    routingStep,
    hierarchicalIpInput,
    hierarchicalPrefixLen,
    lpmTargetIp,
  } = state;

  const steps = getRoutingScenarioSteps(routingScenario);
  const currentStep = steps[routingStep - 1] || steps[0];
  const cidrAnalysis = analyzeHierarchicalIp(hierarchicalIpInput, hierarchicalPrefixLen);
  const matchedRoute = findLongestPrefixMatch(lpmTargetIp, ROUTER_TABLE);

  const handleScenarioChange = (sc: RoutingScenarioId) => {
    dispatch({ type: 'SET_ROUTING_SCENARIO', payload: sc });
    notify(
      sc === 'SAME_VLAN_SWITCH'
        ? 'Scénario Switch L2 : livraison directe dans le même VLAN 10 sans routeur'
        : sc === 'INTER_VLAN_ROUTER'
        ? 'Scénario VLAN + Routeur : bascule vers la Passerelle via Trunk 802.1Q'
        : 'Scénario Passerelle WAN : routage par défaut 0.0.0.0/0 vers Internet',
      'info'
    );
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-slate-800 pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs text-slate-400">
            <span>Couches 2 & 3 OSI</span>
            <span className="mx-2">·</span>
            <span>Switch MAC / CAM</span>
            <span className="mx-2">·</span>
            <span>VLAN IEEE 802.1Q</span>
            <span className="mx-2">·</span>
            <span>Routeur & Passerelle</span>
            <span className="mx-2">·</span>
            <span>Adressage Hiérarchique CIDR</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Switch, VLAN 802.1Q, Routeur, Passerelle & Adressage Hiérarchique
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Comprenez comment un commutateur L2 isole les VLAN, pourquoi un hôte envoie ses paquets distants à sa passerelle par défaut, comment le routeur L3 réécrit les adresses MAC et pourquoi l’adressage IP hiérarchique permet le routage mondial.
          </p>
        </div>

        {/* Interactive Scenario Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start">
          {[
            { id: 'SAME_VLAN_SWITCH', label: '1. Switch (Même VLAN)' },
            { id: 'INTER_VLAN_ROUTER', label: '2. VLAN + Routeur (Trunk)' },
            { id: 'EXTERNAL_GATEWAY', label: '3. Passerelle (0.0.0.0/0)' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => handleScenarioChange(item.id as RoutingScenarioId)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                routingScenario === item.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: Two-Zone Interactive Traversal Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone (8 cols): Visual Topology & Live Frame Header Evolution */}
        <div className="lg:col-span-8 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-6">
          {/* Interactive Stepper Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="space-y-0.5">
              <div className="text-xs font-mono text-sky-400">
                Étape {currentStep.stepNumber}/{steps.length} · Couche OSI L{currentStep.osiLayer}
              </div>
              <h2 className="text-base font-semibold text-white">{currentStep.actionTitle}</h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => dispatch({ type: 'SET_ROUTING_STEP', payload: routingStep - 1 })}
                disabled={routingStep <= 1}
                className="p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition-colors"
                aria-label="Étape précédente"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1">
                {steps.map(s => (
                  <button
                    key={s.stepNumber}
                    onClick={() => dispatch({ type: 'SET_ROUTING_STEP', payload: s.stepNumber })}
                    className={`w-7 h-7 rounded text-xs font-mono font-semibold transition-colors ${
                      routingStep === s.stepNumber
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    {s.stepNumber}
                  </button>
                ))}
              </div>
              <button
                onClick={() => dispatch({ type: 'SET_ROUTING_STEP', payload: routingStep + 1 })}
                disabled={routingStep >= steps.length}
                className="p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition-colors"
                aria-label="Étape suivante"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive SVG Architecture Diagram (PCs <-> Switch VLANs <-> Trunk 802.1Q <-> Router / Gateway) */}
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto">
            <svg viewBox="0 0 760 220" className="w-full h-auto min-w-[540px]">
              {/* VLAN 10 Zone */}
              <rect x="14" y="14" width="220" height="92" rx="8" fill="rgba(56, 189, 248, 0.06)" stroke="#0284c7" strokeDasharray="4 3" />
              <text x="24" y="32" className="fill-sky-400 text-[10px] font-mono font-semibold">
                VLAN 10 · 192.168.10.0/24
              </text>
              <rect x="24" y="42" width="95" height="52" rx="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="71" y="63" textAnchor="middle" className="fill-white text-[10px] font-semibold">PC-Compta-1</text>
              <text x="71" y="80" textAnchor="middle" className="fill-sky-300 text-[9px] font-mono">.10.10</text>

              <rect x="129" y="42" width="95" height="52" rx="6" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
              <text x="176" y="63" textAnchor="middle" className="fill-white text-[10px] font-semibold">PC-Compta-2</text>
              <text x="176" y="80" textAnchor="middle" className="fill-slate-400 text-[9px] font-mono">.10.20</text>

              {/* VLAN 30 Zone */}
              <rect x="14" y="118" width="220" height="88" rx="8" fill="rgba(16, 185, 129, 0.06)" stroke="#059669" strokeDasharray="4 3" />
              <text x="24" y="136" className="fill-emerald-400 text-[10px] font-mono font-semibold">
                VLAN 30 · 10.10.30.0/24
              </text>
              <rect x="24" y="146" width="198" height="48" rx="6" fill="#0f172a" stroke="#10b981" strokeWidth="1.5" />
              <text x="123" y="166" textAnchor="middle" className="fill-white text-[10px] font-semibold">Serveur-ERP (Port Access Fa0/4)</text>
              <text x="123" y="182" textAnchor="middle" className="fill-emerald-300 text-[9px] font-mono">10.10.30.50</text>

              {/* Access Links to Switch */}
              <line x1="234" y1="68" x2="320" y2="105" stroke="#38bdf8" strokeWidth="2" />
              <text x="276" y="75" textAnchor="middle" className="fill-slate-400 text-[9px] font-mono">Access VLAN 10</text>
              <line x1="234" y1="168" x2="320" y2="125" stroke="#10b981" strokeWidth="2" />
              <text x="276" y="162" textAnchor="middle" className="fill-slate-400 text-[9px] font-mono">Access VLAN 30</text>

              {/* Switch L2 */}
              <rect
                x="320"
                y="72"
                width="135"
                height="80"
                rx="8"
                fill="#0f172a"
                stroke={currentStep.osiLayer === 2 ? '#38bdf8' : '#475569'}
                strokeWidth={currentStep.osiLayer === 2 ? '2.5' : '1.5'}
              />
              <text x="387" y="102" textAnchor="middle" className="fill-white text-[11px] font-semibold">Switch L2</text>
              <text x="387" y="118" textAnchor="middle" className="fill-slate-400 text-[9px] font-mono">Table MAC + VLANs</text>
              <text x="387" y="135" textAnchor="middle" className="fill-amber-300 text-[9px] font-mono">Isolation L2 stricte</text>

              {/* Trunk Link 802.1Q */}
              <line
                x1="455"
                y1="112"
                x2="565"
                y2="112"
                stroke={routingScenario === 'SAME_VLAN_SWITCH' ? '#334155' : '#f59e0b'}
                strokeWidth="3"
                strokeDasharray={routingScenario === 'SAME_VLAN_SWITCH' ? '4 4' : 'none'}
              />
              <text x="510" y="96" textAnchor="middle" className="fill-amber-300 text-[9px] font-mono font-semibold">
                Trunk 802.1Q
              </text>
              <text x="510" y="128" textAnchor="middle" className="fill-slate-400 text-[8.5px] font-mono">
                Tag VID 10 / 20 / 30
              </text>

              {/* Router L3 & Default Gateways */}
              <rect
                x="565"
                y="62"
                width="175"
                height="100"
                rx="8"
                fill="#0f172a"
                stroke={currentStep.osiLayer === 3 && routingScenario !== 'SAME_VLAN_SWITCH' ? '#10b981' : '#475569'}
                strokeWidth={currentStep.osiLayer === 3 && routingScenario !== 'SAME_VLAN_SWITCH' ? '2.5' : '1.5'}
              />
              <text x="652" y="86" textAnchor="middle" className="fill-white text-[11px] font-semibold">Routeur L3 / Passerelle</text>
              <text x="652" y="105" textAnchor="middle" className="fill-sky-300 text-[9px] font-mono">Gi0/0.10 : 192.168.10.1</text>
              <text x="652" y="121" textAnchor="middle" className="fill-amber-300 text-[9px] font-mono">Gi0/0.20 : 192.168.20.1</text>
              <text x="652" y="137" textAnchor="middle" className="fill-emerald-300 text-[9px] font-mono">Gi0/0.30 : 10.10.30.1</text>
              <text x="652" y="152" textAnchor="middle" className="fill-slate-400 text-[8.5px] font-mono">WAN 0.0.0.0/0 → Internet</text>
            </svg>
          </div>

          {/* Step Explanation & Live Frame Fields */}
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-slate-950/80 p-4 rounded-lg border border-slate-800">
              {currentStep.explanationFr}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs tabular-nums">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-500">MAC Source → Destination (L2)</div>
                <div className="text-sky-300 mt-1 break-all">{currentStep.frameSummary.srcMac}</div>
                <div className="text-amber-300 break-all">→ {currentStep.frameSummary.dstMac}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-500">Étiquette VLAN (IEEE 802.1Q)</div>
                <div className="text-emerald-300 mt-1 font-semibold">{currentStep.frameSummary.vlanTag8021q}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">TPID 0x8100 (4 octets sur Trunk)</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-[11px] text-slate-500">IP Source → Destination (L3)</div>
                <div className="text-slate-200 mt-1">{currentStep.frameSummary.srcIp}</div>
                <div className="text-emerald-400">→ {currentStep.frameSummary.dstIp} (TTL: {currentStep.frameSummary.ttl})</div>
              </div>
            </div>
          </div>

          {/* Switch MAC Table & VLAN Overview */}
          <div className="border-t border-slate-800 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Table de Commutation CAM (MAC → Port + VLAN) du Switch L2
            </h3>
            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 px-3">Adresse MAC</th>
                    <th className="py-2 px-3">Port Physique</th>
                    <th className="py-2 px-3">Mode Port</th>
                    <th className="py-2 px-3">VLAN ID</th>
                    <th className="py-2 px-3">Équipement raccordé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                  {SWITCH_MAC_TABLE.map(row => (
                    <tr key={`${row.mac}-${row.vlanId}`}>
                      <td className="py-1.5 px-3 text-sky-300">{row.mac}</td>
                      <td className="py-1.5 px-3 text-slate-200">{row.port}</td>
                      <td className="py-1.5 px-3 text-amber-300">
                        {row.mode === 'TRUNK_802_1Q' ? 'Trunk 802.1Q' : 'Access'}
                      </td>
                      <td className="py-1.5 px-3 text-emerald-300">VLAN {row.vlanId}</td>
                      <td className="py-1.5 px-3 text-slate-400 font-sans">{row.hostLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Zone (4 cols): Role Synthesis & Definitions */}
        <div className="lg:col-span-4 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-5">
          <h2 className="text-base font-semibold text-white">Synthèse des 4 Équipements & Concepts</h2>

          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="font-semibold text-sky-400">1. Switch (Commutateur · Couche 2)</div>
              <p className="text-slate-300 leading-relaxed">
                Relie les machines d’un <strong>même VLAN / réseau local</strong> grâce à leur <strong>adresse MAC</strong> physique. Ne regarde jamais l’adresse IP et ne décrémente pas le TTL.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="font-semibold text-amber-400">2. VLAN (IEEE 802.1Q · Segmentation L2)</div>
              <p className="text-slate-300 leading-relaxed">
                Découpe un switch physique en plusieurs réseaux logiques étanches. Un port <strong>Access</strong> n’appartient qu’à un VLAN (trame sans tag), tandis qu’un port <strong>Trunk</strong> transporte plusieurs VLAN via un tag de 4 octets (<code className="text-amber-300">0x8100</code>).
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="font-semibold text-emerald-400">3. Routeur (Couche 3)</div>
              <p className="text-slate-300 leading-relaxed">
                Interconnecte des réseaux IP distincts (ex. VLAN 10 ↔ VLAN 30 ↔ Internet). Il lit l’IP destination, choisit le meilleur préfixe (LPM), décrémente le TTL et <strong>réécrit les adresses MAC</strong> à chaque saut.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="font-semibold text-slate-100">4. Passerelle par défaut (Gateway)</div>
              <p className="text-slate-300 leading-relaxed">
                Porte de sortie d’un sous-réseau (l’IP locale du routeur, ex. <code className="text-sky-300">192.168.10.1</code>). Dès qu’une IP cible est hors du masque local, le PC envoie la trame vers l’adresse MAC de sa passerelle.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4 space-y-2">
            <div className="text-xs font-semibold text-slate-200">VLANs configurés dans le lab</div>
            <div className="space-y-1.5 font-mono text-[11px] tabular-nums">
              {VLAN_DEFINITIONS.map(v => (
                <div key={v.vlanId} className="flex items-center justify-between text-slate-300 bg-slate-950 px-3 py-2 rounded border border-slate-800">
                  <span>{v.name}</span>
                  <span className="text-sky-400">{v.gatewayIp}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: Hierarchical Addressing (CIDR) & Longest Prefix Match */}
      <div className="border-t border-slate-800 pt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Hierarchical IPv4 Binary Split & Aggregation Explainer */}
        <div className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white">
              Adressage Hiérarchique (IPv4 CIDR) vs Adressage Plat (MAC)
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Une adresse MAC est <strong>plate</strong> (liée au fabricant, aucune structure géographique). Une adresse IP est <strong>hiérarchique</strong> (<code className="text-sky-300">Préfixe Réseau</code> + <code className="text-amber-300">Identifiant Hôte</code>), ce qui permet aux routeurs d’agréger des millions de machines derrière un seul préfixe.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="hier-ip" className="block text-xs font-medium text-slate-300 mb-1">
                Adresse IPv4 à décomposer
              </label>
              <input
                id="hier-ip"
                type="text"
                value={hierarchicalIpInput}
                onChange={e => dispatch({ type: 'SET_HIERARCHICAL_IP', payload: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <label htmlFor="hier-prefix" className="text-slate-300 font-medium">
                  Longueur du Préfixe CIDR
                </label>
                <span className="font-mono text-sky-400 font-bold">/{cidrAnalysis.prefixLength}</span>
              </div>
              <input
                id="hier-prefix"
                type="range"
                min={8}
                max={30}
                value={cidrAnalysis.prefixLength}
                onChange={e => dispatch({ type: 'SET_HIERARCHICAL_PREFIX', payload: Number(e.target.value) })}
                className="w-full accent-sky-500 mt-2"
              />
            </div>
          </div>

          {/* 32-Bit Hierarchical Visual Strip */}
          <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-sky-400 font-semibold">
                Bits Réseau / Hiérarchie ({cidrAnalysis.networkBitsCount} bits)
              </span>
              <span className="text-amber-400 font-semibold">
                Bits Hôte / Machine ({cidrAnalysis.hostBitsCount} bits)
              </span>
            </div>

            <div className="flex flex-wrap gap-1 font-mono text-xs">
              {Array.from(cidrAnalysis.ipBinary32).map((bit, idx) => {
                const isNet = idx < cidrAnalysis.networkBitsCount;
                const octetBoundary = idx > 0 && idx % 8 === 0;
                return (
                  <React.Fragment key={idx}>
                    {octetBoundary && <span className="text-slate-600 font-bold mx-0.5">.</span>}
                    <span
                      className={`w-5 h-6 rounded flex items-center justify-center font-bold ${
                        isNet
                          ? 'bg-sky-950/70 text-sky-300 border border-sky-700/60'
                          : 'bg-amber-950/60 text-amber-300 border border-amber-700/60'
                      }`}
                    >
                      {bit}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800 font-mono text-xs tabular-nums">
              <div>
                <div className="text-slate-500 text-[10px]">Masque décimal</div>
                <div className="text-slate-200">{cidrAnalysis.subnetMask}</div>
              </div>
              <div>
                <div className="text-slate-500 text-[10px]">Adresse Réseau</div>
                <div className="text-sky-400 font-semibold">{cidrAnalysis.networkAddress}/{cidrAnalysis.prefixLength}</div>
              </div>
              <div>
                <div className="text-slate-500 text-[10px]">Broadcast</div>
                <div className="text-amber-300">{cidrAnalysis.broadcastAddress}</div>
              </div>
              <div>
                <div className="text-slate-500 text-[10px]">Hôtes utilisables</div>
                <div className="text-emerald-400 font-semibold">{cidrAnalysis.usableHostCount.toLocaleString('fr-FR')}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Longest Prefix Match (LPM) Router Lookup */}
        <div className="lg:col-span-5 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white">
              Testeur Longest Prefix Match (LPM) sur Routeur L3
            </h2>
            <p className="text-xs text-slate-400">
              Un routeur choisit toujours l’entrée de sa table dont le masque est le <strong>plus long (le plus spécifique)</strong>.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['192.168.10.20', '10.10.30.50', '10.10.99.5', '8.8.8.8'].map(ip => (
              <button
                key={ip}
                onClick={() => dispatch({ type: 'SET_LPM_TARGET_IP', payload: ip })}
                className={`px-2.5 py-1 rounded text-xs font-mono border transition-colors ${
                  lpmTargetIp === ip
                    ? 'bg-sky-600 text-white border-sky-500'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                {ip}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">Préfixe</th>
                  <th className="py-2 px-3">Interface</th>
                  <th className="py-2 px-3">Next-Hop</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                {ROUTER_TABLE.map(route => {
                  const isWinner =
                    matchedRoute?.destinationPrefix === route.destinationPrefix &&
                    matchedRoute?.prefixLength === route.prefixLength;
                  return (
                    <tr
                      key={`${route.destinationPrefix}/${route.prefixLength}`}
                      className={isWinner ? 'bg-emerald-950/40 text-emerald-300 font-semibold' : 'text-slate-400'}
                    >
                      <td className="py-2 px-3">
                        {route.destinationPrefix}/{route.prefixLength} {isWinner ? '← CHOISI' : ''}
                      </td>
                      <td className="py-2 px-3">{route.exitInterface}</td>
                      <td className="py-2 px-3">{route.nextHop}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

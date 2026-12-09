/**
 * Switch L2, VLAN (IEEE 802.1Q), Router L3, Default Gateway & Hierarchical Addressing View
 * Interactive simulator explaining MAC switching, VLAN tagging/isolation, inter-VLAN routing,
 * default gateway ARP decision, and CIDR hierarchical addressing (Longest Prefix Match).
 */

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { useNetworkStore } from '../store/stateManager';
import { useErrorManager } from '../errors/errorManager';
import {
  VLAN_DEFINITIONS,
  SWITCH_MAC_TABLE,
  ROUTER_TABLE,
  PUBLIC_WAN_IP,
  ADMINISTRATIVE_DISTANCE_REFERENCE,
  TIE_BREAK_SCENARIOS,
  TieBreakScenarioId,
  getRoutingScenarioSteps,
  analyzeHierarchicalIp,
  evaluateRoutingTableLookup,
} from '../utils/routingVlanEngine';
import { NatMode, RoutingScenarioId } from '../types/network';

export const RoutingVlanView: React.FC = () => {
  const { state, dispatch } = useNetworkStore();
  const { notify } = useErrorManager();
  const {
    routingScenario,
    routingStep,
    hierarchicalIpInput,
    hierarchicalPrefixLen,
    lpmTargetIp,
    natMode,
    natSessions,
  } = state;

  const [putDefaultRouteFirst, setPutDefaultRouteFirst] = useState(false);
  const [tieBreakScenarioId, setTieBreakScenarioId] = useState<TieBreakScenarioId>('PROTOCOL_AD_CONFLICT');
  const [simulateOspfDown, setSimulateOspfDown] = useState(false);

  const steps = getRoutingScenarioSteps(routingScenario);
  const currentStep = steps[routingStep - 1] || steps[0];
  const cidrAnalysis = analyzeHierarchicalIp(hierarchicalIpInput, hierarchicalPrefixLen);

  const orderedRouterTable = putDefaultRouteFirst ? [...ROUTER_TABLE].reverse() : ROUTER_TABLE;
  const lookupEval = evaluateRoutingTableLookup(lpmTargetIp, orderedRouterTable);

  const activeTieBreakScenario =
    TIE_BREAK_SCENARIOS.find(s => s.id === tieBreakScenarioId) || TIE_BREAK_SCENARIOS[0];
  const tieBreakEntries =
    tieBreakScenarioId === 'FLOATING_STATIC' && simulateOspfDown
      ? activeTieBreakScenario.entries.filter(e => e.protocol !== 'OSPF')
      : activeTieBreakScenario.entries;
  const tieBreakEval = evaluateRoutingTableLookup(activeTieBreakScenario.targetIp, tieBreakEntries);

  const handleScenarioChange = (sc: RoutingScenarioId) => {
    dispatch({ type: 'SET_ROUTING_SCENARIO', payload: sc });
    notify(
      sc === 'SAME_VLAN_SWITCH'
        ? 'Switch L2 : livraison directe dans le même VLAN 10 sans routeur'
        : sc === 'INTER_VLAN_ROUTER'
        ? 'Switch L2 + Routeur externe : passage par Trunk 802.1Q (Router-on-a-Stick)'
        : sc === 'L3_SWITCH_SVI'
        ? 'Switch L3 (Multicouche) : routage inter-VLAN matériel via SVI Vlan10 -> Vlan30'
        : sc === 'NAT_PAT_TRANSLATION'
        ? 'NAT / PAT (NAPT) : translation IP privée + port source vers IP publique 203.0.113.45'
        : 'Passerelle WAN : routage par défaut 0.0.0.0/0 vers Internet',
      'info'
    );
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-slate-800 pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs text-slate-400">
            <span>Couches 2, 3 & 4 OSI</span>
            <span className="mx-2">·</span>
            <span>Switch L2 & L3</span>
            <span className="mx-2">·</span>
            <span>VLAN 802.1Q</span>
            <span className="mx-2">·</span>
            <span>Passerelle & NAT / PAT</span>
            <span className="mx-2">·</span>
            <span>CIDR Hiérarchique</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Switch L2/L3, VLAN, Routeur, NAT/PAT & Adressage Hiérarchique
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Comparez le commutateur niveau 2 et 3, la passerelle par défaut, la translation d’adresses et de ports (<strong>NAT / PAT</strong>) et l’adressage IP hiérarchique.
          </p>
        </div>

        {/* Interactive Scenario Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start">
          {[
            { id: 'SAME_VLAN_SWITCH', label: '1. Switch L2' },
            { id: 'INTER_VLAN_ROUTER', label: '2. Switch + Routeur' },
            { id: 'L3_SWITCH_SVI', label: '3. Switch L3 (SVI)' },
            { id: 'EXTERNAL_GATEWAY', label: '4. Passerelle WAN' },
            { id: 'NAT_PAT_TRANSLATION', label: '5. NAT & PAT' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => handleScenarioChange(item.id as RoutingScenarioId)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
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

              {/* Switch L2 or Multilayer L3 */}
              <rect
                x="305"
                y="66"
                width="160"
                height="92"
                rx="8"
                fill="#0f172a"
                stroke={
                  routingScenario === 'L3_SWITCH_SVI'
                    ? '#10b981'
                    : currentStep.osiLayer === 2
                    ? '#38bdf8'
                    : '#475569'
                }
                strokeWidth={routingScenario === 'L3_SWITCH_SVI' || currentStep.osiLayer === 2 ? '2.5' : '1.5'}
              />
              <text x="385" y="94" textAnchor="middle" className="fill-white text-[11px] font-semibold">
                {routingScenario === 'L3_SWITCH_SVI' ? 'Switch Niveau 3 (ASIC)' : 'Switch Niveau 2'}
              </text>
              <text x="385" y="111" textAnchor="middle" className="fill-slate-400 text-[9px] font-mono">
                {routingScenario === 'L3_SWITCH_SVI' ? 'CAM + Table FIB / TCAM' : 'Table MAC + VLANs'}
              </text>
              <text
                x="385"
                y="128"
                textAnchor="middle"
                className={routingScenario === 'L3_SWITCH_SVI' ? 'fill-emerald-300 text-[9px] font-mono font-semibold' : 'fill-amber-300 text-[9px] font-mono'}
              >
                {routingScenario === 'L3_SWITCH_SVI' ? 'SVI Vlan10 ↔ SVI Vlan30' : 'Isolation L2 stricte'}
              </text>
              {routingScenario === 'L3_SWITCH_SVI' && (
                <text x="385" y="144" textAnchor="middle" className="fill-sky-300 text-[8.5px] font-mono">
                  Routage interne 10–100 Gbps
                </text>
              )}

              {/* Trunk Link 802.1Q */}
              <line
                x1="465"
                y1="112"
                x2="565"
                y2="112"
                stroke={
                  routingScenario === 'SAME_VLAN_SWITCH' || routingScenario === 'L3_SWITCH_SVI'
                    ? '#334155'
                    : '#f59e0b'
                }
                strokeWidth="3"
                strokeDasharray={
                  routingScenario === 'SAME_VLAN_SWITCH' || routingScenario === 'L3_SWITCH_SVI' ? '4 4' : 'none'
                }
              />
              <text x="515" y="96" textAnchor="middle" className="fill-amber-300 text-[9px] font-mono font-semibold">
                {routingScenario === 'L3_SWITCH_SVI' ? 'Bypass Trunk' : 'Trunk 802.1Q'}
              </text>
              <text x="515" y="128" textAnchor="middle" className="fill-slate-400 text-[8.5px] font-mono">
                {routingScenario === 'L3_SWITCH_SVI' ? 'Routé en interne' : 'Tag VID 10 / 20 / 30'}
              </text>

              {/* Router L3 & Default Gateways */}
              <rect
                x="565"
                y="62"
                width="175"
                height="100"
                rx="8"
                fill="#0f172a"
                stroke={
                  currentStep.osiLayer === 3 &&
                  routingScenario !== 'SAME_VLAN_SWITCH' &&
                  routingScenario !== 'L3_SWITCH_SVI'
                    ? '#10b981'
                    : '#475569'
                }
                strokeWidth={
                  currentStep.osiLayer === 3 &&
                  routingScenario !== 'SAME_VLAN_SWITCH' &&
                  routingScenario !== 'L3_SWITCH_SVI'
                    ? '2.5'
                    : '1.5'
                }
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
          <h2 className="text-base font-semibold text-white">Rôle des Équipements L2 & L3</h2>

          <div className="space-y-3.5 text-xs">
            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-sky-400">1. Switch Niveau 2 (Commutateur L2)</div>
              <p className="text-slate-300 leading-relaxed">
                Commute les trames dans un <strong>même VLAN</strong> via leur <strong>adresse MAC</strong> (table CAM). Ne lit ni l’IP ni le TTL.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-emerald-400">2. Switch Niveau 3 (Multicouche / SVI)</div>
              <p className="text-slate-300 leading-relaxed">
                Combine un switch L2 et un moteur de routage <strong>matériel ASIC (TCAM/FIB)</strong>. Porte des interfaces virtuelles <strong>SVI</strong> (<code className="text-emerald-300">Vlan10</code>, <code className="text-emerald-300">Vlan30</code>) pour router entre VLANs à 10–100 Gbps sans routeur externe.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-amber-400">3. VLAN IEEE 802.1Q</div>
              <p className="text-slate-300 leading-relaxed">
                Segmente un switch en domaines de diffusion isolés. Port <strong>Access</strong> (sans tag) vs port <strong>Trunk</strong> (<code className="text-amber-300">0x8100</code>).
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-slate-100">4. Routeur WAN & Passerelle par défaut</div>
              <p className="text-slate-300 leading-relaxed">
                La <strong>Passerelle</strong> (ex. <code className="text-sky-300">192.168.10.1</code>) est l’IP de sortie locale (SVI sur Switch L3 ou sous-interface sur Routeur). Le <strong>Routeur dédié</strong> gère en plus le NAT, BGP, VPN IPsec et la sortie Internet.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4 space-y-2">
            <div className="text-xs font-semibold text-slate-200">VLANs & SVI configurés dans le lab</div>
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

      {/* SECTION 2: Detailed Comparison & Concrete Examples — Switch L2 vs Switch L3 */}
      <div className="border-t border-slate-800 pt-8 space-y-6">
        <div className="space-y-1 max-w-3xl">
          <h2 className="text-lg font-bold text-white">
            Comparatif Détaillé & Exemples Concrets : Switch Niveau 2 vs Switch Niveau 3
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Un commutateur de niveau 3 ne remplace pas totalement un routeur WAN de bordure, mais il élimine le goulet d’étranglement entre VLANs au cœur d’un campus ou d’un datacenter.
          </p>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Critère technique</th>
                <th className="py-3 px-4 text-sky-400">Commutateur Niveau 2 (Switch L2)</th>
                <th className="py-3 px-4 text-emerald-400">Commutateur Niveau 3 (Switch L3 / Multicouche)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 bg-slate-900/50 text-slate-300">
              <tr>
                <td className="py-3 px-4 font-semibold text-white">Couche OSI & Adresse analysée</td>
                <td className="py-3 px-4">Couche 2 (Liaison) · Adresse <strong>MAC</strong> (48 bits) + ID VLAN</td>
                <td className="py-3 px-4">Couches 2 & 3 (Liaison + Réseau) · Adresse <strong>MAC</strong> + Adresse <strong>IP</strong> (32 bits)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-white">Tables internes</td>
                <td className="py-3 px-4 font-mono text-[11px]">Table CAM (MAC → Port + VLAN)</td>
                <td className="py-3 px-4 font-mono text-[11px]">Table CAM + Table de routage FIB/TCAM + Table ARP</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-white">Routage inter-VLAN</td>
                <td className="py-3 px-4"><strong>Impossible seul</strong> : exige un lien Trunk 802.1Q vers un routeur externe</td>
                <td className="py-3 px-4"><strong>Natif en interne</strong> via des interfaces SVI (<code className="font-mono text-emerald-300">interface Vlan10</code>, <code className="font-mono text-emerald-300">Vlan30</code>)</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-white">Moteur & Débit</td>
                <td className="py-3 px-4">Puce ASIC L2 à latence ~1 µs (même VLAN uniquement)</td>
                <td className="py-3 px-4">Puce ASIC L2/L3 (CEF matériel) : route entre VLANs à 10–100 Gbps sans CPU</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-white">Modification de la trame</td>
                <td className="py-3 px-4">Aucune sur les MAC ni sur le TTL (seul le tag 802.1Q change entre Access et Trunk)</td>
                <td className="py-3 px-4">Lors d’un routage : <strong>décrémente TTL (-1)</strong>, recalcule Checksum IP et <strong>réécrit MAC Src/Dst</strong></td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-white">Exemples concrets de déploiement</td>
                <td className="py-3 px-4">Switch d’accès d’étage reliant 48 PC/imprimantes/bornes Wi-Fi (ex. Catalyst 2960, Aruba 2530)</td>
                <td className="py-3 px-4">Switch cœur de réseau campus ou ToR datacenter portant toutes les passerelles VLAN + OSPF (ex. Catalyst 9300/9500)</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Two Concrete Walkthrough Examples */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-3">
            <div className="text-xs font-mono text-sky-400">Exemple A · Commutateur Niveau 2 (Même VLAN 10)</div>
            <h3 className="text-sm font-bold text-white">
              PC-Compta-1 (192.168.10.10) envoie un fichier à PC-Compta-2 (192.168.10.20)
            </h3>
            <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside leading-relaxed">
              <li>
                PC-Compta-1 vérifie le masque <code className="font-mono text-sky-300">/24</code> : les deux IP sont dans <code className="font-mono">192.168.10.0/24</code>.
              </li>
              <li>
                Il met <code className="font-mono text-amber-300">Dst MAC = AA:11:22:33:44:02</code> (appris par ARP).
              </li>
              <li>
                Le <strong>Switch L2</strong> lit sa table CAM sur VLAN 10 : <code className="font-mono">AA:11:22:33:44:02 → Fa0/2</code>. Il commute directement la trame vers Fa0/2 sans toucher à l’IP ni au TTL (<code className="font-mono">TTL = 64</code>).
              </li>
            </ol>
          </div>

          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-3">
            <div className="text-xs font-mono text-emerald-400">Exemple B · Commutateur Niveau 3 (Inter-VLAN via SVI)</div>
            <h3 className="text-sm font-bold text-white">
              PC-Compta-1 (VLAN 10 · 192.168.10.10) interroge Serveur-ERP (VLAN 30 · 10.10.30.50)
            </h3>
            <ol className="space-y-2 text-xs text-slate-300 list-decimal list-inside leading-relaxed">
              <li>
                Destination hors <code className="font-mono">/24</code> : le PC envoie la trame vers sa passerelle <code className="font-mono text-sky-300">192.168.10.1</code> (interface virtuelle <strong>SVI Vlan10</strong> du Switch L3).
              </li>
              <li>
                Le <strong>Switch L3</strong> consulte sa table FIB en ASIC (<code className="font-mono">10.10.30.0/24 → SVI Vlan30</code>), décrémente le TTL (<code className="font-mono text-amber-300">64 → 63</code>) et réécrit les MAC (<code className="font-mono">Src = SVI Vlan30</code>, <code className="font-mono">Dst = CC:11:22:33:44:04</code>).
              </li>
              <li>
                Le paquet sort immédiatement sur le port <code className="font-mono">Fa0/4</code> (VLAN 30) à 10–100 Gbps sans jamais passer par un routeur externe.
              </li>
            </ol>
          </div>
        </div>
      </div>

      {/* SECTION 3: Addressing (CIDR, Subnets, Private/Public) & Routing Table (Longest Prefix Match) */}
      <div className="border-t border-slate-800 pt-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 6 Cols: Hierarchical IPv4 Addressing & Subnetting */}
          <div className="lg:col-span-6 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-5">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-white">
                Adressage IPv4, Masque CIDR &amp; Découpe en Sous-Réseaux
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Une adresse MAC est <strong>plate</strong>. Une adresse IPv4 est <strong>hiérarchique</strong> (<code className="text-sky-300">Préfixe Réseau</code> + <code className="text-amber-300">Identifiant Hôte</code>) : l’opération booléenne <code className="text-slate-200">IP AND Masque</code> identifie immédiatement le réseau de destination.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { ip: '192.168.10.42', prefix: 24, label: '192.168.10.42/24' },
                { ip: '172.16.5.130', prefix: 26, label: '172.16.5.130/26' },
                { ip: '10.10.30.50', prefix: 16, label: '10.10.30.50/16' },
                { ip: '100.64.12.5', prefix: 10, label: '100.64.12.5/10 (CGNAT)' },
              ].map(p => (
                <button
                  key={p.label}
                  onClick={() => {
                    dispatch({ type: 'SET_HIERARCHICAL_IP', payload: p.ip });
                    dispatch({ type: 'SET_HIERARCHICAL_PREFIX', payload: p.prefix });
                  }}
                  className="px-2.5 py-1 rounded text-[11px] font-mono bg-slate-950 border border-slate-800 text-slate-300 hover:border-sky-500 transition-colors"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="hier-ip" className="block text-xs font-medium text-slate-300 mb-1">
                  Adresse IPv4 à analyser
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
                    Masque CIDR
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
                  Bits Réseau ({cidrAnalysis.networkBitsCount} bits)
                </span>
                <span className="text-amber-400 font-semibold">
                  Bits Hôte ({cidrAnalysis.hostBitsCount} bits)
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

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800 font-mono text-xs tabular-nums">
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
                <div className="col-span-2">
                  <div className="text-slate-500 text-[10px]">Plage d’hôtes utilisables</div>
                  <div className="text-slate-200">
                    {cidrAnalysis.firstUsableHost} → {cidrAnalysis.lastUsableHost}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 text-[10px]">Capacité (2^h - 2)</div>
                  <div className="text-emerald-400 font-semibold">{cidrAnalysis.usableHostCount.toLocaleString('fr-FR')}</div>
                </div>
              </div>
            </div>

            {/* Private vs Public IPv4 Reference */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] font-mono tabular-nums">
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <div className="font-sans font-semibold text-sky-400 mb-1">Plages Privées (RFC 1918)</div>
                <div className="text-slate-300">10.0.0.0/8 · 172.16.0.0/12</div>
                <div className="text-slate-300">192.168.0.0/16 (LAN domestique/PME)</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <div className="font-sans font-semibold text-amber-400 mb-1">Plages Spéciales</div>
                <div className="text-slate-300">127.0.0.0/8 (Loopback) · 169.254.0.0/16 (APIPA)</div>
                <div className="text-slate-300">100.64.0.0/10 (CGNAT) · 224.0.0.0/4 (Multicast)</div>
              </div>
            </div>
          </div>

          {/* Right 6 Cols: Interactive Routing Table & Longest Prefix Match (LPM) */}
          <div className="lg:col-span-6 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-white">
                  Table de Routage L3 &amp; Algorithme Longest Prefix Match
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Contrairement à un pare-feu (ACL), le routeur <strong>ne s’arrête pas à la 1re ligne qui matche</strong> : il teste toutes les lignes (<code className="text-sky-300">IP &amp; Masque</code>) et retient le <strong>préfixe CIDR le plus long</strong> (<code className="text-emerald-300">/24 &gt; /16 &gt; /0</code>).
                </p>
              </div>
              <button
                onClick={() => setPutDefaultRouteFirst(prev => !prev)}
                className={`px-2.5 py-1.5 rounded text-[11px] font-medium border transition-colors shrink-0 ${
                  putDefaultRouteFirst
                    ? 'bg-amber-950/60 border-amber-600/70 text-amber-200'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                {putDefaultRouteFirst ? 'Ordre normal (/24 en haut)' : 'Mettre 0.0.0.0/0 en 1re ligne'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
              <div className="flex-1">
                <label htmlFor="lpm-ip-input" className="sr-only">IP de destination à router</label>
                <input
                  id="lpm-ip-input"
                  type="text"
                  value={lpmTargetIp}
                  onChange={e => dispatch({ type: 'SET_LPM_TARGET_IP', payload: e.target.value })}
                  placeholder="Ex: 10.10.30.50"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs text-white focus:outline-none focus:border-sky-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['192.168.10.20', '10.10.30.50', '10.10.99.5', '8.8.8.8'].map(ip => (
                  <button
                    key={ip}
                    onClick={() => dispatch({ type: 'SET_LPM_TARGET_IP', payload: ip })}
                    className={`px-2 py-1 rounded text-[11px] font-mono border transition-colors ${
                      lpmTargetIp === ip
                        ? 'bg-sky-600 text-white border-sky-500'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {ip}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 px-2.5">Préfixe Réseau</th>
                    <th className="py-2 px-2.5">Proto · AD · Mét.</th>
                    <th className="py-2 px-2.5">Sortie &amp; Next-Hop</th>
                    <th className="py-2 px-2.5">Test AND</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                  {lookupEval.candidates.map(({ entry, maskedTargetIp, matches, isWinner }) => (
                    <tr
                      key={`${entry.destinationPrefix}/${entry.prefixLength}`}
                      className={
                        isWinner
                          ? 'bg-emerald-950/45 text-emerald-300 font-semibold'
                          : matches
                          ? 'bg-sky-950/25 text-sky-300'
                          : 'text-slate-400'
                      }
                    >
                      <td className="py-2 px-2.5">
                        {entry.destinationPrefix}/{entry.prefixLength}
                      </td>
                      <td className="py-2 px-2.5 text-[11px]">
                        {entry.protocol === 'CONNECTED'
                          ? 'C'
                          : entry.protocol === 'OSPF'
                          ? 'O'
                          : 'B*'}{' '}
                        · AD {entry.adminDistance} · {entry.metric}
                      </td>
                      <td className="py-2 px-2.5 text-[11px]">
                        <div>{entry.exitInterface}</div>
                        <div className="text-slate-400 font-normal">{entry.nextHop}</div>
                      </td>
                      <td className="py-2 px-2.5 text-[11px]">
                        {isWinner
                          ? `● CHOISI (/${entry.prefixLength})`
                          : matches
                          ? `○ Match (/${entry.prefixLength})`
                          : `✗ ${maskedTargetIp}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 leading-relaxed space-y-1">
              {lookupEval.validIp && lookupEval.winningRoute ? (
                <>
                  <div>
                    <strong>Décision pour {lookupEval.normalizedIp} :</strong> {lookupEval.matchingCount} route(s) correspondent au test binaire. Le routeur retient{' '}
                    <code className="font-mono text-emerald-300">
                      {lookupEval.winningRoute.destinationPrefix}/{lookupEval.winningRoute.prefixLength}
                    </code>{' '}
                    car son masque /{lookupEval.winningRoute.prefixLength} est le plus spécifique → envoi sur{' '}
                    <code className="font-mono text-sky-300">{lookupEval.winningRoute.exitInterface}</code> ({lookupEval.winningRoute.nextHop}).
                  </div>
                  {putDefaultRouteFirst && (
                    <div className="text-amber-300">
                      Même placée en 1re ligne, <code className="font-mono">0.0.0.0/0</code> ne bloque jamais une route plus spécifique (/16 ou /24).
                    </div>
                  )}
                </>
              ) : (
                <span className="text-rose-300">▲ Saisissez une adresse IPv4 valide (ex. 10.10.30.50).</span>
              )}
            </div>
          </div>
        </div>

        {/* SECTION 3B: Equal-Prefix Tie-Break Simulator (Administrative Distance -> Metric -> ECMP) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Interactive Tie-Break Scenarios */}
          <div className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">
                En cas d’égalité exacte de préfixe (/N identique) : Distance Administrative → Métrique → ECMP
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Lorsque plusieurs chemins annoncent exactement le <strong>même préfixe réseau</strong> (ex. <code className="font-mono text-sky-300">172.20.40.0/24</code>), le Longest Prefix Match ne suffit plus. Le routeur applique strictement l’ordre suivant :{' '}
                <strong>① Plus faible Distance Administrative (AD)</strong> → <strong>② Plus faible Métrique</strong> → <strong>③ Partage ECMP</strong> si égalité totale.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {TIE_BREAK_SCENARIOS.map(sc => (
                <button
                  key={sc.id}
                  onClick={() => {
                    setTieBreakScenarioId(sc.id);
                    setSimulateOspfDown(false);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    tieBreakScenarioId === sc.id
                      ? 'bg-sky-600 text-white border-sky-500'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>

            {tieBreakScenarioId === 'FLOATING_STATIC' && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs">
                <span className="text-slate-300">
                  État de la fibre principale OSPF (<code className="font-mono text-sky-300">AD 110</code>) :{' '}
                  <strong className={simulateOspfDown ? 'text-rose-400' : 'text-emerald-400'}>
                    {simulateOspfDown ? 'Lien coupé (OSPF retiré)' : 'Fibre active'}
                  </strong>
                </span>
                <button
                  onClick={() => setSimulateOspfDown(prev => !prev)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors shrink-0 ${
                    simulateOspfDown
                      ? 'bg-emerald-950/60 border-emerald-600 text-emerald-200'
                      : 'bg-rose-950/60 border-rose-700 text-rose-200'
                  }`}
                >
                  {simulateOspfDown ? 'Rétablir fibre OSPF' : 'Simuler panne fibre OSPF'}
                </button>
              </div>
            )}

            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 px-2.5">Préfixe</th>
                    <th className="py-2 px-2.5">Protocole</th>
                    <th className="py-2 px-2.5">AD (Fiabilité)</th>
                    <th className="py-2 px-2.5">Métrique (Coût)</th>
                    <th className="py-2 px-2.5">Sortie &amp; Décision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                  {tieBreakEval.candidates.map(({ entry, isWinner }, idx) => (
                    <tr
                      key={`${entry.protocol}-${entry.nextHop}-${idx}`}
                      className={isWinner ? 'bg-emerald-950/45 text-emerald-300 font-semibold' : 'text-slate-400'}
                    >
                      <td className="py-2 px-2.5">
                        {entry.destinationPrefix}/{entry.prefixLength}
                      </td>
                      <td className="py-2 px-2.5">{entry.protocol}</td>
                      <td className="py-2 px-2.5">AD = {entry.adminDistance}</td>
                      <td className="py-2 px-2.5">{entry.metric}</td>
                      <td className="py-2 px-2.5 font-sans text-[11px]">
                        <div className="font-mono">
                          {isWinner
                            ? tieBreakEval.isEcmp
                              ? '● ECMP ACTIF (Égalité)'
                              : '● ROUTE INSTALLÉE'
                            : '✗ Non retenue (RIB backup)'}
                        </div>
                        <div className="text-slate-400 font-normal">
                          {entry.exitInterface} · {entry.note}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 leading-relaxed space-y-1">
              <div>{activeTieBreakScenario.summaryFr}</div>
              <div className="text-sky-300 font-mono text-[11px]">
                Critère décisif appliqué pour {tieBreakEval.normalizedIp} :{' '}
                {tieBreakEval.tieBreakCriterion === 'ADMIN_DISTANCE'
                  ? `Distance Administrative minimale (AD = ${tieBreakEval.winningRoute?.adminDistance}) — la métrique n’est pas comparée entre protocoles différents.`
                  : tieBreakEval.tieBreakCriterion === 'METRIC'
                  ? `Égalité d’AD (${tieBreakEval.winningRoute?.adminDistance}) → départage par métrique minimale (${tieBreakEval.winningRoute?.metric}).`
                  : tieBreakEval.tieBreakCriterion === 'ECMP'
                  ? `Égalité parfaite (/24, AD ${tieBreakEval.winningRoute?.adminDistance}, Métrique ${tieBreakEval.winningRoute?.metric}) → ${tieBreakEval.winningRoutes.length} chemins actifs simultanément (ECMP).`
                  : `Seule route active restante (AD = ${tieBreakEval.winningRoute?.adminDistance}).`}
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Administrative Distance Official Scale & Rules */}
          <div className="lg:col-span-5 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-white">
                Barème des Distances Administratives (AD)
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                La métrique dépend de chaque protocole (sauts RIP ≠ coût OSPF) : on ne peut donc jamais comparer deux métriques de protocoles différents. L’<strong>AD</strong> (0 à 255) tranche d’abord la fiabilité de la source.
              </p>
            </div>

            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 px-2.5">Source / Protocole</th>
                    <th className="py-2 px-2.5 font-mono">AD</th>
                    <th className="py-2 px-2.5">Unité de métrique</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 bg-slate-950/40 text-slate-300">
                  {ADMINISTRATIVE_DISTANCE_REFERENCE.map(item => (
                    <tr key={item.source}>
                      <td className="py-2 px-2.5 font-semibold text-white">{item.source}</td>
                      <td className="py-2 px-2.5 font-mono text-sky-300 font-bold">{item.defaultAd}</td>
                      <td className="py-2 px-2.5 text-[11px] text-slate-400">{item.metricUnit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5 text-xs text-slate-300 leading-relaxed">
              <div className="font-semibold text-amber-300">À retenir : Pourquoi AD passe toujours avant la métrique ?</div>
              <p>
                RIP compte en nombre de sauts (ex. <code className="font-mono">métrique = 2</code>), tandis qu’OSPF additionne des coûts inversement proportionnels à la bande passante (ex. <code className="font-mono">métrique = 20</code> sur fibre 10 Gbps). Comparer <code className="font-mono">2 &lt; 20</code> n’aurait aucun sens : l’AD (<code className="font-mono">110 &lt; 120</code>) donne donc la priorité à OSPF.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 4: NAT & PAT (NAPT / Overload / Port Forwarding) */}
      <div className="border-t border-slate-800 pt-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <h2 className="text-lg font-bold text-white">
              NAT &amp; PAT (Translation d’Adresses IP et de Ports)
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Les adresses privées RFC 1918 (<code className="text-sky-300">192.168.0.0/16</code>, <code className="text-sky-300">10.0.0.0/8</code>, <code className="text-sky-300">172.16.0.0/12</code>) ne sont pas routables sur Internet. Le <strong>NAT</strong> traduit l’adresse IP, tandis que le <strong>PAT</strong> (ou NAPT) traduit à la fois l’IP et le numéro de port TCP/UDP pour partager <strong>une seule IP publique</strong> (<code className="text-emerald-300">{PUBLIC_WAN_IP}</code>) entre des milliers d’appareils.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: 'PAT_OVERLOAD', label: 'PAT / NAPT (Many-to-One)' },
              { id: 'STATIC_NAT', label: 'NAT Statique (1:1)' },
            ] as Array<{ id: NatMode; label: string }>).map(m => (
              <button
                key={m.id}
                onClick={() => dispatch({ type: 'SET_NAT_MODE', payload: m.id })}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  natMode === m.id
                    ? 'bg-sky-600 text-white border-sky-500'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Cols: Live NAT/PAT Translation Table */}
          <div className="lg:col-span-8 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Table de Translation Active du Routeur WAN ({natSessions.length} entrées)
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() =>
                    dispatch({
                      type: 'ADD_PAT_SESSION',
                      payload: {
                        hostLabel: 'PC-Compta-1',
                        internalIp: '192.168.10.10',
                        internalPort: 51000,
                        remoteIp: '8.8.8.8',
                      },
                    })
                  }
                  className="px-2.5 py-1.5 rounded text-xs font-medium bg-sky-950/60 border border-sky-700/60 text-sky-200 hover:bg-sky-900/60 transition-colors"
                >
                  + PC-Compta-1 (:51000)
                </button>
                <button
                  onClick={() =>
                    dispatch({
                      type: 'ADD_PAT_SESSION',
                      payload: {
                        hostLabel: 'PC-Compta-2',
                        internalIp: '192.168.10.20',
                        internalPort: 51000,
                        remoteIp: '1.1.1.1',
                      },
                    })
                  }
                  className="px-2.5 py-1.5 rounded text-xs font-medium bg-amber-950/60 border border-amber-700/60 text-amber-200 hover:bg-amber-900/60 transition-colors"
                >
                  + PC-Compta-2 (:51000)
                </button>
                <button
                  onClick={() =>
                    dispatch({
                      type: 'ADD_PAT_SESSION',
                      payload: {
                        hostLabel: 'PC-Dev-1',
                        internalIp: '192.168.20.15',
                        internalPort: 51000,
                        remoteIp: '142.250.74.46',
                      },
                    })
                  }
                  className="px-2.5 py-1.5 rounded text-xs font-medium bg-emerald-950/60 border border-emerald-700/60 text-emerald-200 hover:bg-emerald-900/60 transition-colors"
                >
                  + PC-Dev-1 (:51000)
                </button>
                <button
                  onClick={() => dispatch({ type: 'RESET_NAT_SESSIONS' })}
                  className="px-2.5 py-1.5 rounded text-xs font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Réinit.
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">IP:Port Privé (LAN)</th>
                    <th className="py-2 px-3">IP:Port Public (WAN)</th>
                    <th className="py-2 px-3">Cible Externe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                  {natSessions.map(s => (
                    <tr key={s.id}>
                      <td className="py-2 px-3 font-sans">
                        <span
                          className={
                            s.direction === 'INBOUND_DNAT'
                              ? 'text-amber-300 font-semibold'
                              : s.mode === 'STATIC_NAT'
                              ? 'text-sky-300 font-semibold'
                              : 'text-emerald-300 font-semibold'
                          }
                        >
                          {s.direction === 'INBOUND_DNAT'
                            ? 'DNAT (Port Fwd)'
                            : s.mode === 'STATIC_NAT'
                            ? 'NAT 1:1'
                            : 'PAT (SNAT+Port)'}
                        </span>
                        <div className="text-[11px] text-slate-400">{s.hostLabel}</div>
                      </td>
                      <td className="py-2 px-3 text-slate-200">
                        {s.internalIp}:{s.internalPort}
                      </td>
                      <td className="py-2 px-3 text-emerald-300 font-semibold">
                        {s.translatedPublicIp}:{s.translatedPublicPort}
                      </td>
                      <td className="py-2 px-3 text-slate-400">
                        {s.remoteIp}:{s.remotePort}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Observez que même si <strong>PC-Compta-1</strong> et <strong>PC-Compta-2</strong> utilisent tous les deux le même port source local <code className="font-mono text-amber-300">:51000</code>, le routeur PAT leur attribue des ports publics distincts (<code className="font-mono text-emerald-300">:40001</code>, <code className="font-mono text-emerald-300">:40002</code>...) sur la même IP publique <code className="font-mono">{PUBLIC_WAN_IP}</code> afin de savoir exactement à qui renvoyer chaque réponse.
            </p>
          </div>

          {/* Right 4 Cols: Comparison Summary (NAT vs PAT vs DNAT) */}
          <div className="lg:col-span-4 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-3.5 text-xs">
            <h3 className="text-base font-semibold text-white">Différences NAT vs PAT vs DNAT</h3>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-sky-400">1. NAT Statique (1:1) &amp; Dynamique (M:N)</div>
              <p className="text-slate-300 leading-relaxed">
                Traduit uniquement l’<strong>adresse IP</strong> sans modifier les ports. Exige <strong>1 IP publique par machine</strong> connectée simultanément (coûteux en IPv4).
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-emerald-400">2. PAT / NAPT / NAT Overload (Many-to-One)</div>
              <p className="text-slate-300 leading-relaxed">
                Traduit l’<strong>IP source + le port source</strong> (couches L3 + L4). Utilisé par toutes les box Internet et routeurs d’entreprise pour connecter jusqu’à ~65 000 flux derrière 1 seule IP publique.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-amber-400">3. Redirection de Port (Port Forwarding / DNAT)</div>
              <p className="text-slate-300 leading-relaxed">
                Inverse entrant : redirige le trafic reçu sur <code className="font-mono text-amber-300">{PUBLIC_WAN_IP}:8443</code> vers un serveur interne précis (<code className="font-mono">10.10.30.50:443</code>) en réécrivant l’IP/port de destination.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

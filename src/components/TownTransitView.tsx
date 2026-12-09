/**
 * Intra-Town, Inter-City (Inter-Ville), & DSLAM Copper Access Network Transit View
 * Lets the user switch between Intra-Town FTTH/5G loop, Inter-City DWDM Backbone,
 * and DSLAM (NRA xDSL copper loop -> optical BRAS aggregation), trigger incidents,
 * and explore copper attenuation vs optical fiber.
 */

import React from 'react';
import { useNetworkStore } from '../store/stateManager';
import { useErrorManager } from '../errors/errorManager';
import { TownPacketCanvas } from './TownPacketCanvas';
import {
  TOWN_NODES,
  INTERCITY_NODES,
  DSLAM_NODES,
  computeActiveTownPath,
  calculateTownPathMetrics,
  calculateXdslMetrics,
} from '../utils/townJourneyEngine';
import { TownIncidentType, TownPacketType, TownSimulationScope, XdslStandard } from '../types/network';

export const TownTransitView: React.FC = () => {
  const { state, dispatch } = useNetworkStore();
  const { notify } = useErrorManager();
  const {
    townScope,
    townIncident,
    townPacketType,
    townSpeedMultiplier,
    selectedTownNodeId,
    selectedInterCityNodeId,
    selectedDslamNodeId,
    dslamLineDistanceMeters,
    dslamStandard,
    townMetrics,
  } = state;

  const activePath = computeActiveTownPath(townScope, townIncident);
  const pathMetrics = calculateTownPathMetrics(activePath.pathLinks, townIncident, 1500);
  const xdslMetrics = calculateXdslMetrics(
    dslamLineDistanceMeters,
    dslamStandard,
    townIncident === 'COPPER_XTALK_NOISE'
  );

  const selectedTownNode = TOWN_NODES.find(n => n.id === selectedTownNodeId) || TOWN_NODES[0];
  const selectedCityNode = INTERCITY_NODES.find(n => n.id === selectedInterCityNodeId) || INTERCITY_NODES[0];
  const selectedDslamNode = DSLAM_NODES.find(n => n.id === selectedDslamNodeId) || DSLAM_NODES[3];

  const handleScopeChange = (scope: TownSimulationScope) => {
    dispatch({ type: 'SET_TOWN_SCOPE', payload: scope });
    notify(
      scope === 'INTER_CITIES'
        ? 'Mode Dorsale Inter-Ville DWDM activé (Paris – Bourgogne – Lyon – Marseille)'
        : scope === 'ACCESS_DSLAM'
        ? 'Mode Boucle Cuivre & DSLAM (NRA) activé : ADSL2+ / VDSL2 vers collecte fibre'
        : 'Mode Boucle Locale Intra-Ville activé (FTTH, 5G & Siphon fluvial)',
      'info'
    );
  };

  const handleIncident = (inc: TownIncidentType) => {
    dispatch({ type: 'SET_TOWN_INCIDENT', payload: inc });
    notify(`Scénario physique appliqué : ${inc}`, inc === 'NONE' ? 'success' : 'warning');
  };

  const activeLocalNode = townScope === 'ACCESS_DSLAM' ? selectedDslamNode : selectedTownNode;

  return (
    <div className="space-y-8">
      {/* Header & Scale Switcher */}
      <div className="border-b border-slate-800 pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs text-slate-400">
            <span>Ingénierie Télécom</span>
            <span className="mx-2">·</span>
            <span>Boucle Cuivre DSLAM (NRA)</span>
            <span className="mx-2">·</span>
            <span>FTTH G.652D (1310 nm)</span>
            <span className="mx-2">·</span>
            <span>DWDM Bande C (1550 nm)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Traversée du Paquet : DSLAM Cuivre, Intra-Ville & Inter-Ville
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Explorez l’accès cuivre historique par <strong>DSLAM (NRA)</strong> face à la fibre <strong>FTTH</strong> (<code className="text-sky-300">204 190 km/s</code>) jusqu’aux artères nationales DWDM reliant Paris, Lyon et Marseille.
          </p>
        </div>

        {/* Scope Selector: Intra-Ville vs Inter-Ville vs DSLAM */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start">
          {[
            { id: 'INTRA_TOWN', label: '1. Intra-Ville (FTTH)' },
            { id: 'INTER_CITIES', label: '2. Inter-Ville (DWDM)' },
            { id: 'ACCESS_DSLAM', label: '3. Boucle Cuivre & DSLAM' },
          ].map(sc => (
            <button
              key={sc.id}
              onClick={() => handleScopeChange(sc.id as TownSimulationScope)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                townScope === sc.id
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone (8 cols): Interactive 60 FPS Canvas & Node Inspector */}
        <div className="lg:col-span-8 space-y-6">
          <TownPacketCanvas />

          {/* Selected Infrastructure Node Inspector */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
            {townScope === 'INTER_CITIES' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">{selectedCityNode.name}</h2>
                    <div className="text-xs text-slate-400">
                      {selectedCityNode.regionName} · Système Autonome BGP <span className="font-mono text-sky-400">{selectedCityNode.asName}</span>
                    </div>
                  </div>
                  <div className="text-xs font-mono text-emerald-400 tabular-nums">
                    Capacité DWDM : {selectedCityNode.dwdmCapacityTbps} Tbps ({selectedCityNode.activeWavelengths} λ)
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{selectedCityNode.descriptionFr}</p>
                <div className="grid grid-cols-3 gap-3 font-mono text-xs tabular-nums">
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-slate-500 text-[11px]">Gain Amplificateur EDFA</div>
                    <div className="text-sm font-bold text-amber-400 mt-0.5">+{selectedCityNode.edfaGainDb} dB</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-slate-500 text-[11px]">Rapport OSNR Optique</div>
                    <div className="text-sm font-bold text-emerald-400 mt-0.5">{selectedCityNode.osnrDb} dB</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-slate-500 text-[11px]">Longueurs d’onde actives</div>
                    <div className="text-sm font-bold text-sky-400 mt-0.5">{selectedCityNode.activeWavelengths} canaux</div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">{activeLocalNode.label}</h2>
                    <div className="text-xs text-slate-400">
                      {activeLocalNode.districtName} · {activeLocalNode.equipmentModel}
                    </div>
                  </div>
                  <div className="text-xs font-mono text-sky-400">
                    Couche OSI L{activeLocalNode.osiLayer}
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{activeLocalNode.descriptionFr}</p>
                <div className="grid grid-cols-3 gap-3 font-mono text-xs tabular-nums">
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-slate-500 text-[11px]">Bilan Optique / Signal</div>
                    <div className="text-sm font-bold text-emerald-400 mt-0.5">
                      {activeLocalNode.opticalPowerDbm !== 0 ? `${activeLocalNode.opticalPowerDbm} dBm` : 'Cuivre / Radio'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-slate-500 text-[11px]">Charge File Tampon</div>
                    <div className="text-sm font-bold text-amber-400 mt-0.5">{activeLocalNode.queueLoadPercent}%</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-slate-500 text-[11px]">Adresse IP / MAC</div>
                    <div className="text-xs font-bold text-slate-200 mt-0.5 truncate">
                      {activeLocalNode.ipAddress || activeLocalNode.macAddress || 'Passif L1'}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Zone (4 cols): Incidents, xDSL / DSLAM Line Parameters, Packet Type & Telemetry */}
        <div className="lg:col-span-4 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-6">
          {/* DSLAM Copper Line Interactive Controls when ACCESS_DSLAM is active */}
          {townScope === 'ACCESS_DSLAM' && (
            <div className="space-y-4 border-b border-slate-800 pb-5">
              <h2 className="text-base font-semibold text-white">Simulateur Ligne Cuivre & DSLAM</h2>

              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'ADSL2+', label: 'ADSL2+' },
                  { id: 'VDSL2_17a', label: 'VDSL2 17a' },
                  { id: 'VDSL2_35b', label: 'VDSL2 35b' },
                ] as Array<{ id: XdslStandard; label: string }>).map(std => (
                  <button
                    key={std.id}
                    onClick={() => dispatch({ type: 'SET_DSLAM_STANDARD', payload: std.id })}
                    className={`px-2 py-1.5 rounded text-xs font-mono font-semibold border transition-colors ${
                      dslamStandard === std.id
                        ? 'bg-amber-600 text-white border-amber-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {std.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <label htmlFor="dslam-dist-slider" className="text-slate-300 font-medium">
                    Distance Domicile ↔ DSLAM (NRA)
                  </label>
                  <span className="font-mono text-amber-400 tabular-nums">{dslamLineDistanceMeters} m</span>
                </div>
                <input
                  id="dslam-dist-slider"
                  type="range"
                  min={100}
                  max={5000}
                  step={50}
                  value={dslamLineDistanceMeters}
                  onChange={e => dispatch({ type: 'SET_DSLAM_DISTANCE', payload: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-500">Débit Descendant</div>
                  <div className="text-sm font-bold text-emerald-400">{xdslMetrics.downstreamMbps} Mbps</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-500">Débit Montant</div>
                  <div className="text-sm font-bold text-sky-400">{xdslMetrics.upstreamMbps} Mbps</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-500">Atténuation @ 1 MHz</div>
                  <div className="text-sm font-bold text-amber-400">{xdslMetrics.attenuation1MhzDb} dB</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-500">Porteuses DMT actives</div>
                  <div className="text-sm font-bold text-slate-200">
                    {xdslMetrics.activeDmtTones}/{xdslMetrics.totalDmtTones}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Incident Controls */}
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-white">Incidents Physiques & Résilience</h2>
            <div className="space-y-2">
              {(townScope === 'INTER_CITIES'
                ? [
                    { id: 'NONE', label: '● Nominal : Artère LGV Fibre G.652D' },
                    { id: 'TGV_FIBER_CUT', label: '▲ Rupture LGV : Protection RTE 400 kV OPGW' },
                    { id: 'EDFA_PUMP_FAIL', label: '▲ Dégradation Pompage Laser EDFA (OSNR)' },
                  ]
                : townScope === 'ACCESS_DSLAM'
                ? [
                    { id: 'NONE', label: '● Nominal : Boucle Cuivre & Collecte 10G' },
                    { id: 'COPPER_XTALK_NOISE', label: '▲ Diaphonie FEXT (Interférences paires cuivre)' },
                    { id: 'RUSH_HOUR', label: '▲ Saturation Collecte DSLAM -> BRAS' },
                  ]
                : [
                    { id: 'NONE', label: '● Nominal : Boucle FTTH & Siphon Fluvial' },
                    { id: 'FIBER_CUT', label: '▲ Coup de Pelleteuse : Basculement 5G 28 GHz' },
                    { id: 'RAIN_STORM', label: '▲ Orage 60 mm/h : Atténuation ITU-R P.838' },
                    { id: 'RUSH_HOUR', label: '▲ Heure de Pointe : Bufferbloat Routeur POP' },
                  ]
              ).map(inc => (
                <button
                  key={inc.id}
                  onClick={() => handleIncident(inc.id as TownIncidentType)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-medium border transition-colors ${
                    townIncident === inc.id
                      ? 'bg-sky-950/60 border-sky-500 text-white font-semibold'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {inc.label}
                </button>
              ))}
            </div>
          </div>

          {/* Packet Type & Speed */}
          <div className="border-t border-slate-800 pt-5 space-y-3">
            <h3 className="text-xs font-semibold text-slate-300">Profil de Flux Applicatif</h3>
            <div className="grid grid-cols-2 gap-2">
              {(['HTTP_GET', 'STREAM_4K', 'ICMP_PING', 'VOIP_CALL'] as TownPacketType[]).map(pt => (
                <button
                  key={pt}
                  onClick={() => {
                    dispatch({ type: 'SET_TOWN_PACKET_TYPE', payload: pt });
                    dispatch({ type: 'EMIT_TOWN_PACKET', payload: pt });
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-mono font-medium border transition-colors ${
                    townPacketType === pt
                      ? 'bg-slate-800 border-sky-500 text-sky-300 font-semibold'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {pt}
                </button>
              ))}
            </div>

            <div className="pt-2">
              <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                <span>Vitesse d’animation</span>
                <span className="font-mono text-sky-400">{townSpeedMultiplier}x</span>
              </div>
              <div className="flex gap-1.5">
                {[0.5, 1, 2, 4].map(spd => (
                  <button
                    key={spd}
                    onClick={() => dispatch({ type: 'SET_TOWN_SPEED', payload: spd })}
                    className={`flex-1 py-1.5 rounded text-xs font-mono font-semibold border ${
                      townSpeedMultiplier === spd
                        ? 'bg-sky-600 text-white border-sky-500'
                        : 'bg-slate-950 text-slate-400 border-slate-800'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Physical Telemetry Summary */}
          <div className="border-t border-slate-800 pt-5 space-y-3">
            <h3 className="text-xs font-semibold text-slate-300">Bilan Physique de Traversée</h3>
            <div className="grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-500 text-[11px]">Distance Totale</div>
                <div className="text-sm font-bold text-sky-400 mt-0.5">
                  {pathMetrics.totalDistanceMeters >= 10000
                    ? `${(pathMetrics.totalDistanceMeters / 1000).toFixed(0)} km`
                    : `${pathMetrics.totalDistanceMeters} m`}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-500 text-[11px]">Délai Propagation</div>
                <div className="text-sm font-bold text-emerald-400 mt-0.5">
                  {pathMetrics.totalLatencyUs >= 1000
                    ? `${(pathMetrics.totalLatencyUs / 1000).toFixed(2)} ms`
                    : `${pathMetrics.totalLatencyUs} µs`}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-500 text-[11px]">Rapport OSNR / SNR</div>
                <div className="text-sm font-bold text-amber-400 mt-0.5">{pathMetrics.opticalSnrDb} dB</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <div className="text-slate-500 text-[11px]">Paquets Livrés</div>
                <div className="text-sm font-bold text-slate-200 mt-0.5">{townMetrics.totalPacketsDelivered}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: Detailed DSLAM Engineering Breakdown & Comparison with FTTH OLT */}
      <div className="border-t border-slate-800 pt-8 space-y-6">
        <div className="space-y-1 max-w-3xl">
          <h2 className="text-lg font-bold text-white">
            Architecture & Rôle du DSLAM (Digital Subscriber Line Access Multiplexer)
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Installé dans le <strong>NRA</strong> (Nœud de Raccordement d’Abonnés) ou dans un sous-répartiteur rapproché (NRA-MeD), le DSLAM est l’équipement charnière qui transforme des centaines de lignes téléphoniques en cuivre en un flux optique unique vers le réseau de l’opérateur.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="font-semibold text-amber-400">1. Séparation Fréquentielle (Filtre POTS)</div>
            <p className="text-slate-300 leading-relaxed">
              À l’entrée du DSLAM, un filtre passe-bas/passe-haut sépare la voix analogique RTC (<strong>0–4 kHz</strong>) envoyée vers le commutateur téléphonique, des porteuses hautes fréquences xDSL (<strong>25 kHz à 35,3 MHz</strong>).
            </p>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="font-semibold text-sky-400">2. Modulation DMT & Démodulation QAM</div>
            <p className="text-slate-300 leading-relaxed">
              Le DSLAM découpe le spectre cuivre en sous-porteuses espacées de <code className="font-mono text-sky-300">4,3125 kHz</code> (512 en ADSL2+, jusqu’à 4096/8192 en VDSL2). Plus la ligne est longue, plus les hautes fréquences s’atténuent (<code className="font-mono">~13,8 dB/km @ 1 MHz</code>).
            </p>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="font-semibold text-emerald-400">3. Multiplexage & Collecte vers BRAS/BNG</div>
            <p className="text-slate-300 leading-relaxed">
              Il agrège le trafic de 500 à 4 000 abonnés sur un lien fibre optique <strong>10G Ethernet</strong> (avec étiquetage VLAN / QinQ) jusqu’au routeur <strong>BRAS/BNG</strong>, qui attribue l’adresse IP publique.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse text-xs tabular-nums">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Maillon du réseau</th>
                <th className="py-3 px-4 text-amber-400">Réseau Cuivre (xDSL / DSLAM)</th>
                <th className="py-3 px-4 text-sky-400">Remplaçant Fibre Optique (FTTH / OLT)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 bg-slate-900/50 text-slate-300">
              <tr>
                <td className="py-2.5 px-4 font-semibold text-white">Équipement chez l’abonné</td>
                <td className="py-2.5 px-4">Modem xDSL (modulation électrique DMT sur cuivre)</td>
                <td className="py-2.5 px-4"><strong>ONT</strong> (<em>Optical Network Terminal</em>) : conversion Ethernet ↔ laser</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-white">Rue &amp; Boucle locale</td>
                <td className="py-2.5 px-4">Paire de cuivre 0,4 mm + Sous-répartiteur (SR)</td>
                <td className="py-2.5 px-4">Fibre monomode G.652D + <strong>PM</strong> (coupleur optique passif 1:32 / 1:64 sans électricité)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-white">Équipement central (Cœur accès)</td>
                <td className="py-2.5 px-4"><strong>DSLAM</strong> au <strong>NRA</strong> (Central téléphonique historique)</td>
                <td className="py-2.5 px-4"><strong>OLT</strong> au <strong>NRO</strong> (<em>Nœud de Raccordement Optique</em>)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-white">Technologie &amp; Longueurs d’onde</td>
                <td className="py-2.5 px-4">ADSL2+ (2,2 MHz) · VDSL2 17a/35b (jusqu’à 35 MHz)</td>
                <td className="py-2.5 px-4"><strong>GPON</strong> (1490/1310 nm · 2,5 Gbps) · <strong>XGS-PON</strong> (1577/1270 nm · 10 Gbps)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-white">Atténuation &amp; Portée</td>
                <td className="py-2.5 px-4 font-mono text-amber-300">~13,8 dB/km @ 1 MHz (chute rapide au-delà de 1 km)</td>
                <td className="py-2.5 px-4 font-mono text-emerald-300">0,35 dB/km @ 1310 nm (plein débit jusqu’à 20 km du NRO)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-white">Débit &amp; Énergie</td>
                <td className="py-2.5 px-4">1–20 Mbps (ADSL2+) · 30–100 Mbps (VDSL2 &lt; 1 km) · Sensible diaphonie</td>
                <td className="py-2.5 px-4">1 à 10 Gbps symétriques · Immunité électromagnétique · 3× à 4× moins d’énergie</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Why DSLAM is being replaced by OLT / NRO */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">
            Pourquoi le DSLAM et le cuivre sont-ils remplacés par la fibre (OLT au NRO) ?
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300 leading-relaxed">
            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-amber-300">1. Limite physique du cuivre</div>
              <p className="text-slate-400">
                L’effet de peau atténue les hautes fréquences proportionnellement à √f et génère de la diaphonie (FEXT) entre câbles voisins : impossible de garantir le gigabit sur plusieurs kilomètres de cuivre.
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-sky-300">2. Portée 20 km &amp; 10 Gbps symétriques</div>
              <p className="text-slate-400">
                Un seul OLT au NRO dessert un territoire bien plus vaste qu’un NRA (jusqu’à 20 km sans amplificateur intermédiaire), tout en offrant des débits symétriques GPON / XGS-PON stables.
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="font-semibold text-emerald-300">3. Sobriété énergétique &amp; arrêt du RTC</div>
              <p className="text-slate-400">
                La boucle optique passive (PM) ne consomme aucune électricité dans la rue, et l’extinction progressive du réseau cuivre permet de fermer des milliers de NRA énergivores (3× à 4× moins de consommation électrique).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * IPv4 Fragmentation & Reassembly View (RFC 791 & RFC 1191 PMTUD)
 * Interactive MTU bottleneck splitter, 8-byte offset calculator, out-of-order RAM reassembly,
 * RFC 791 error/loss/corruption mechanisms, and detection vs recovery matrix across OSI layers.
 */

import React from 'react';
import { Play, RotateCcw, Shuffle, Clock, AlertTriangle, ShieldCheck } from 'lucide-react';
import { useNetworkStore } from '../store/stateManager';
import { useErrorManager } from '../errors/errorManager';

export const IpFragmentationView: React.FC = () => {
  const { state, dispatch } = useNetworkStore();
  const { notify } = useErrorManager();
  const { fragOptions, fragPlan, reassemblyBuffer, isFragAutoPlaying } = state;

  const handleToggleDf = () => {
    const nextDf = !fragOptions.isDfSet;
    dispatch({ type: 'UPDATE_FRAG_OPTIONS', payload: { isDfSet: nextDf } });
    notify(
      nextDf
        ? 'Drapeau DF=1 (Don’t Fragment) activé : mode Path MTU Discovery (RFC 1191)'
        : 'Drapeau DF=0 : fragmentation IPv4 autorisée sur le routeur',
      'info'
    );
  };

  const handleOutOfOrder = () => {
    dispatch({ type: 'RECEIVE_OUT_OF_ORDER_SEQUENCE' });
    notify('Arrivée dans le désordre simulée (du dernier fragment vers le premier)', 'info');
  };

  const handleAdvanceTimer = () => {
    dispatch({ type: 'TICK_REASSEMBLY_TIMER', payload: 10 });
  };

  const totalExpected = Math.max(1, reassemblyBuffer.expectedTotalPayloadBytes);

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-slate-800 pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs text-slate-400">
            <span>Couche 3 Réseau</span>
            <span className="mx-2">·</span>
            <span>RFC 791 Fragmentation & Minuteur 30s</span>
            <span className="mx-2">·</span>
            <span>RFC 1191 PMTUD (ICMP Type 3 Code 4)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Fragmentation IP par Goulet MTU & Réassemblage Hôte
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Testez la découpe en multiples de 8 octets (<code className="text-sky-300">Fragment Offset</code>), simulez l’arrivée dans le désordre, la perte de fragment, la corruption FCS CRC32 et l’expiration du minuteur RFC 791 sur l’hôte récepteur.
          </p>
        </div>

        {/* Preset MTU Links */}
        <div className="flex flex-wrap items-center gap-2 self-start">
          {[
            { label: 'Ethernet (MTU 1500)', mtu: 1500 },
            { label: 'Tunnel GRE/IPsec (MTU 1400)', mtu: 1400 },
            { label: 'RFC 791 Min (MTU 576)', mtu: 576 },
          ].map(p => (
            <button
              key={p.mtu}
              onClick={() => dispatch({ type: 'UPDATE_FRAG_OPTIONS', payload: { bottleneckMtu: p.mtu } })}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                fragOptions.bottleneckMtu === p.mtu
                  ? 'bg-sky-600 text-white border-sky-500'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone (8 cols): Interactive Fragment Cards & Host B RAM Reassembly */}
        <div className="lg:col-span-8 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-6">
          {/* Case DF=1 Drop Alert */}
          {fragPlan.isDroppedDueToDf && fragPlan.icmpError ? (
            <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-700/70 space-y-2">
              <div className="text-sm font-bold text-rose-300">
                ▲ REJET ROUTEUR (DF=1) : Paquet ({fragPlan.originalPacketSize} octets) &gt; MTU ({fragPlan.bottleneckMtu} octets)
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{fragPlan.icmpError.description}</p>
              <div className="text-xs font-mono text-amber-300 pt-1">
                Action PMTUD : Le routeur détruit le paquet et renvoie ICMP Type 3 Code 4. L’hôte source abaisse son MSS TCP à {fragPlan.icmpError.pmtudSuggestedMtu - 40} octets.
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">
                  Fragments IPv4 Générés ({fragPlan.totalFragmentsCount} fragments · Payload max : {fragPlan.maxFragmentDataSize} octets)
                </span>
                <span className="font-mono text-slate-400 tabular-nums">
                  ID Paquet : 0x{fragPlan.identification.toString(16).toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {fragPlan.fragments.map(frag => {
                  const isReceived = reassemblyBuffer.receivedFragments.some(
                    rf => rf.fragmentIndex === frag.fragmentIndex
                  );
                  const isDropped = reassemblyBuffer.droppedFragmentIndices.includes(frag.fragmentIndex);
                  const isCorrupted = reassemblyBuffer.corruptedFragmentIndices.includes(frag.fragmentIndex);
                  const arrivalPos = reassemblyBuffer.arrivalOrder.indexOf(frag.fragmentIndex);

                  const cardBorder = isReceived
                    ? 'bg-emerald-950/25 border-emerald-600/60'
                    : isDropped
                    ? 'bg-rose-950/25 border-rose-700/60'
                    : isCorrupted
                    ? 'bg-amber-950/25 border-amber-600/60'
                    : 'bg-slate-950 border-slate-800';

                  return (
                    <div
                      key={frag.fragmentIndex}
                      className={`p-3.5 rounded-lg border font-mono text-xs space-y-2.5 transition-colors ${cardBorder}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sky-300">
                          Fragment #{frag.fragmentIndex + 1}
                          {arrivalPos !== -1 && (
                            <span className="ml-2 text-[10px] text-emerald-300">
                              (Arrivé #{arrivalPos + 1})
                            </span>
                          )}
                        </span>
                        <span
                          className={`text-[11px] font-sans font-semibold ${
                            isReceived
                              ? 'text-emerald-400'
                              : isDropped
                              ? 'text-rose-400'
                              : isCorrupted
                              ? 'text-amber-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {isReceived
                            ? '● Reçu en RAM'
                            : isDropped
                            ? '▲ PERDU EN TRANSIT'
                            : isCorrupted
                            ? '▲ REJETÉ (FCS/Checksum)'
                            : '○ En attente'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-800/80 tabular-nums">
                        <div>
                          <span className="block text-slate-500">Total Len</span>
                          <span className="text-slate-200 font-semibold">{frag.totalLength} B</span>
                        </div>
                        <div>
                          <span className="block text-slate-500">Offset (×8B)</span>
                          <span className="text-amber-300 font-semibold">{frag.fragmentOffset}</span>
                        </div>
                        <div>
                          <span className="block text-slate-500">Drapeau MF</span>
                          <span className="text-emerald-300 font-semibold">{frag.mf ? '1 (Suite)' : '0 (Fin)'}</span>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-400">
                        Octets utiles : [{frag.byteRangeStart}..{frag.byteRangeEnd}] ({frag.payloadLength} B)
                      </div>

                      {/* Action Buttons per fragment */}
                      <div className="flex flex-wrap gap-1.5 pt-1 font-sans">
                        <button
                          onClick={() =>
                            dispatch({ type: 'RECEIVE_FRAGMENT_BY_INDEX', payload: frag.fragmentIndex })
                          }
                          disabled={isReceived || reassemblyBuffer.isTimedOut || reassemblyBuffer.isComplete}
                          className="flex-1 px-2.5 py-1.5 rounded text-[11px] font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 transition-colors"
                        >
                          Transmettre
                        </button>
                        <button
                          onClick={() => {
                            dispatch({ type: 'DROP_FRAGMENT_BY_INDEX', payload: frag.fragmentIndex });
                            notify(`Perte simulée sur Fragment #${frag.fragmentIndex + 1} : minuteur RFC 791 actif`, 'warning');
                          }}
                          disabled={isReceived || isDropped || reassemblyBuffer.isTimedOut || reassemblyBuffer.isComplete}
                          className="px-2 py-1.5 rounded text-[11px] font-medium bg-rose-950/60 border border-rose-700/60 text-rose-300 hover:bg-rose-900/60 disabled:opacity-40 transition-colors"
                        >
                          Simuler Perte
                        </button>
                        <button
                          onClick={() => {
                            dispatch({ type: 'CORRUPT_FRAGMENT_BY_INDEX', payload: frag.fragmentIndex });
                            notify(`Bit corrompu sur Fragment #${frag.fragmentIndex + 1} : rejeté par FCS CRC32 / Checksum`, 'warning');
                          }}
                          disabled={isReceived || isCorrupted || reassemblyBuffer.isTimedOut || reassemblyBuffer.isComplete}
                          className="px-2 py-1.5 rounded text-[11px] font-medium bg-amber-950/60 border border-amber-700/60 text-amber-300 hover:bg-amber-900/60 disabled:opacity-40 transition-colors"
                        >
                          Corrompre FCS
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Host B Reassembly Buffer Visualizer */}
          <div className="border-t border-slate-800 pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Tampon RAM de Réassemblage (Hôte B) & Minuteur RFC 791
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleOutOfOrder}
                  disabled={fragPlan.isDroppedDueToDf || fragPlan.totalFragmentsCount <= 1}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-amber-950/60 border border-amber-700/60 text-amber-200 hover:bg-amber-900/60 disabled:opacity-40 transition-colors flex items-center gap-1.5"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Simuler Désordre
                </button>
                <button
                  onClick={handleAdvanceTimer}
                  disabled={reassemblyBuffer.isComplete || reassemblyBuffer.isTimedOut}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 disabled:opacity-40 transition-colors flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5" /> Avancer Timer (+10s)
                </button>
                <button
                  onClick={() => dispatch({ type: 'SET_FRAG_AUTO_PLAY', payload: !isFragAutoPlaying })}
                  disabled={fragPlan.isDroppedDueToDf || reassemblyBuffer.isComplete || reassemblyBuffer.isTimedOut}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 transition-colors flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" /> Auto
                </button>
                <button
                  onClick={() => dispatch({ type: 'RESET_REASSEMBLY_BUFFER' })}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Vider RAM
                </button>
              </div>
            </div>

            {/* RAM Memory Byte Map */}
            {!fragPlan.isDroppedDueToDf && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>Carte Mémoire RAM (0 → {reassemblyBuffer.expectedTotalPayloadBytes - 1} octets)</span>
                  <span className={reassemblyBuffer.timerSecondsRemaining <= 10 && !reassemblyBuffer.isComplete ? 'text-rose-400 font-bold' : 'text-sky-300'}>
                    Minuteur RFC 791 : {reassemblyBuffer.timerSecondsRemaining}s restantes
                  </span>
                </div>
                <div className="h-9 w-full rounded-lg bg-slate-950 border border-slate-800 overflow-hidden flex">
                  {fragPlan.fragments.map(frag => {
                    const widthPct = (frag.payloadLength / totalExpected) * 100;
                    const isRecv = reassemblyBuffer.receivedFragments.some(
                      rf => rf.fragmentIndex === frag.fragmentIndex
                    );
                    const isDrop = reassemblyBuffer.droppedFragmentIndices.includes(frag.fragmentIndex);
                    const isCorr = reassemblyBuffer.corruptedFragmentIndices.includes(frag.fragmentIndex);
                    return (
                      <div
                        key={frag.fragmentIndex}
                        style={{ width: `${widthPct}%` }}
                        className={`h-full border-r border-slate-900 last:border-r-0 flex items-center justify-center text-[10px] font-mono font-semibold transition-colors ${
                          reassemblyBuffer.isTimedOut
                            ? 'bg-rose-950/60 text-rose-400'
                            : isRecv
                            ? 'bg-emerald-600/35 text-emerald-200'
                            : isDrop || isCorr
                            ? 'bg-rose-900/35 text-rose-300'
                            : 'bg-slate-900/60 text-slate-500'
                        }`}
                      >
                        #{frag.fragmentIndex + 1} ({frag.fragmentOffset * 8}B)
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Status & Error Outcome Box */}
            <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-3 font-mono text-xs tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Octets en RAM : <strong className="text-sky-400">{reassemblyBuffer.receivedPayloadBytes}</strong> / {reassemblyBuffer.expectedTotalPayloadBytes} B
                </span>
                <span>
                  Trous mémoire :{' '}
                  <strong className={reassemblyBuffer.missingByteRanges.length === 0 ? 'text-emerald-400' : 'text-amber-400'}>
                    {reassemblyBuffer.missingByteRanges.length}
                  </strong>
                </span>
              </div>

              {reassemblyBuffer.arrivalOrder.length > 0 && (
                <div className="text-[11px] text-sky-300">
                  Ordre réel d’arrivée : {reassemblyBuffer.arrivalOrder.map(i => `#${i + 1}`).join(' → ')}
                </div>
              )}

              {reassemblyBuffer.missingByteRanges.length > 0 && !reassemblyBuffer.isTimedOut && (
                <div className="text-[11px] text-amber-300">
                  Plages manquantes en attente :{' '}
                  {reassemblyBuffer.missingByteRanges.map(r => `[${r.start}..${r.end}]`).join(', ')}
                </div>
              )}

              {reassemblyBuffer.isComplete && (
                <div className="p-3 rounded bg-emerald-950/50 border border-emerald-600/60 text-emerald-300 font-sans">
                  ● Datagramme IPv4 intégralement réassemblé (tous les fragments placés selon leur <code className="font-mono">Fragment Offset</code> sans trou) et transmis à la couche Transport L4.
                </div>
              )}

              {reassemblyBuffer.isTimedOut && (
                <div className="p-3.5 rounded bg-rose-950/50 border border-rose-600/70 text-rose-200 font-sans space-y-1.5">
                  <div className="font-bold text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    ▲ EXPIRATION DU MINUTEUR RFC 791 : PURGE COMPLÈTE DU TAMPON RAM
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">
                    Un ou plusieurs fragments manquaient à la fin du délai. En IPv4, il n’y a <strong>aucune retransmission sélective de fragment</strong> : l’hôte B détruit tous les fragments déjà reçus (0 octet conservé).
                  </p>
                  <div className="text-[11px] font-mono text-amber-300">
                    {reassemblyBuffer.icmpTimeExceededSent
                      ? '● Fragment Offset=0 reçu → Envoi ICMP Time Exceeded (Type 11, Code 1 : Fragment Reassembly Time Exceeded) vers la source.'
                      : '○ Fragment Offset=0 absent → Purge silencieuse (RFC 791 interdit d’envoyer ICMP Type 11 Code 1 sans le 1er fragment).'}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    <strong>Récupération :</strong> La couche Transport (TCP) détectera l’absence d’ACK et retransmettra le segment complet via son timer RTO.
                  </div>
                </div>
              )}

              {/* Live Kernel Reassembly Log */}
              <div className="border-t border-slate-800 pt-2.5 space-y-1 text-[11px] text-slate-400">
                {reassemblyBuffer.logMessages.slice(-4).map((msg, i) => (
                  <div key={i}>› {msg}</div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Zone (4 cols): Sliders & RFC 791 Math */}
        <div className="lg:col-span-4 bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-6">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-white">Paramètres Paquet & MTU</h2>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="pkt-size-slider" className="text-slate-300 font-medium">
                  Taille Totale du Paquet IP
                </label>
                <span className="font-mono text-sky-400 tabular-nums">{fragOptions.packetTotalSize} octets</span>
              </div>
              <input
                id="pkt-size-slider"
                type="range"
                min={400}
                max={6000}
                step={100}
                value={fragOptions.packetTotalSize}
                onChange={e =>
                  dispatch({ type: 'UPDATE_FRAG_OPTIONS', payload: { packetTotalSize: Number(e.target.value) } })
                }
                className="w-full accent-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="mtu-slider" className="text-slate-300 font-medium">
                  MTU du Lien Goulet (Routeur)
                </label>
                <span className="font-mono text-amber-400 tabular-nums">{fragOptions.bottleneckMtu} octets</span>
              </div>
              <input
                id="mtu-slider"
                type="range"
                min={296}
                max={1500}
                step={8}
                value={fragOptions.bottleneckMtu}
                onChange={e =>
                  dispatch({ type: 'UPDATE_FRAG_OPTIONS', payload: { bottleneckMtu: Number(e.target.value) } })
                }
                className="w-full accent-amber-500"
              />
            </div>

            <div className="pt-2">
              <button
                onClick={handleToggleDf}
                className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold border transition-colors ${
                  fragOptions.isDfSet
                    ? 'bg-rose-950/60 border-rose-600 text-rose-300'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                Drapeau DF (Don’t Fragment) : {fragOptions.isDfSet ? '1 (Activé - PMTUD)' : '0 (Désactivé - Découpe permise)'}
              </button>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-5 space-y-2 text-xs text-slate-400">
            <div className="font-semibold text-slate-200">Règle d’Alignement sur 8 Octets</div>
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[11px] text-sky-300">
              MaxData = ⌊(MTU - 20) / 8⌋ × 8 = {fragPlan.maxFragmentDataSize} B
            </div>
            <p className="leading-relaxed">
              Le champ <code className="text-slate-300">Fragment Offset</code> ne dispose que de 13 bits : chaque unité vaut donc 8 octets.
            </p>
          </div>

          <div className="border-t border-slate-800 pt-5 space-y-2 text-xs text-slate-300">
            <div className="font-semibold text-amber-300">Pourquoi 1 seul fragment perdu détruit tout le paquet ?</div>
            <p className="text-slate-400 leading-relaxed">
              L’IP est sans connexion et sans acquittement : si 1 fragment sur 3 est perdu (ou rejeté pour erreur CRC), l’hôte B ne peut jamais combler le trou mémoire et purge les 2 autres fragments à l’expiration du minuteur.
            </p>
          </div>
        </div>
      </div>

      {/* SECTION 2: Out-of-Order Causes & Reassembly Algorithm */}
      <div className="border-t border-slate-800 pt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-bold text-white">
            Pourquoi les paquets/fragments arrivent-ils dans le désordre ?
          </h2>
          <div className="space-y-3 text-xs text-slate-300">
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <div className="font-semibold text-sky-400">1. Routage multi-chemins (ECMP / Load Balancing)</div>
              <p className="text-slate-400 mt-1 leading-relaxed">
                Sur Internet, les routeurs répartissent le trafic sur plusieurs liens parallèles (ex. fibre TGV vs fibre autoroute). Le fragment #2 peut prendre une route de 12 ms pendant que le #1 passe par un chemin de 25 ms.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <div className="font-semibold text-amber-400">2. Reconvergence dynamique (OSPF / BGP)</div>
              <p className="text-slate-400 mt-1 leading-relaxed">
                Lorsqu’un lien tombe ou change de métrique pendant l’envoi d’une rafale, les premiers paquets suivent l’ancien chemin et les suivants basculent sur le nouveau plus rapide.
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <div className="font-semibold text-emerald-400">3. Retransmission radio L2 (Wi-Fi / 5G ARQ) & Files QoS</div>
              <p className="text-slate-400 mt-1 leading-relaxed">
                Si le fragment #1 subit une interférence radio sur Wi-Fi, la couche L2 le réémet localement pendant que le fragment #2 est déjà acheminé plus loin, inversant l’ordre d’arrivée.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="text-base font-bold text-white">
            Que se passe-t-il si les fragments arrivent dans le désordre ?
          </h2>
          <div className="space-y-3 text-xs text-slate-300">
            <p className="text-slate-400 leading-relaxed">
              L’hôte récepteur n’a <strong>aucun besoin de recevoir les fragments dans l’ordre séquentiel</strong>. Il regroupe d’abord les fragments partageant le même quadruplet <code className="text-sky-300">(IP Source, IP Dest, Protocole, Identification)</code>, puis applique 3 règles :
            </p>
            <ul className="space-y-2.5 text-slate-300">
              <li className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <strong className="text-sky-400">Placement direct en RAM par Offset :</strong> chaque fragment est copié à l’indice mémoire <code className="font-mono text-amber-300">Offset × 8</code> octets. Même si le #3 arrive en premier, il se place directement à la fin du tampon.
              </li>
              <li className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <strong className="text-emerald-400">Détermination de la taille totale via MF=0 :</strong> tant que le dernier fragment (<code className="font-mono">MF = 0</code>) n’est pas arrivé, l’hôte ne connaît pas la longueur totale exacte, mais stocke déjà les autres morceaux reçus.
              </li>
              <li className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                <strong className="text-amber-300">Remontée à la couche L4 (TCP/UDP) :</strong> dès que le compteur de trous mémoire tombe à 0 et que <code className="font-mono">MF = 0</code> est présent, le paquet IP reconstitué est livré. Si c’est du TCP non fragmenté qui arrive hors-ordre, c’est le tampon TCP (numéros de séquence + SACK) qui réordonne.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* SECTION 3: Error Detection (Testing) vs Error Correction/Recovery Matrix */}
      <div className="border-t border-slate-800 pt-8 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h2 className="text-lg font-bold text-white">
            Tester les Erreurs (Détection) vs Corriger les Erreurs (Récupération) sur la Pile OSI
          </h2>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Couche OSI</th>
                <th className="py-3 px-4 text-sky-400">Mécanismes pour TESTER / DÉTECTER l’erreur</th>
                <th className="py-3 px-4 text-emerald-400">Mécanismes pour CORRIGER / RÉCUPÉRER</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 bg-slate-900/50 text-slate-300">
              <tr>
                <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">L1 Physique</td>
                <td className="py-3 px-4">
                  Codes en ligne (Manchester, 8b/10b, PAM4) & surveillance du rapport signal/bruit optique (OSNR).
                </td>
                <td className="py-3 px-4">
                  <strong>FEC (Forward Error Correction : Reed-Solomon / LDPC)</strong> : ajoute des bits de redondance permettant au récepteur optique/5G de corriger les bits inversés sans réémission.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">L2 Liaison (Ethernet / Wi-Fi)</td>
                <td className="py-3 px-4">
                  <strong>FCS CRC32 (IEEE 802.3)</strong> sur 4 octets en queue de trame + bit de parité. Détecte 100 % des erreurs simples, doubles et rafales ≤ 32 bits.
                </td>
                <td className="py-3 px-4">
                  <strong>Ethernet filaire :</strong> aucune correction, jette la trame silencieusement.<br />
                  <strong>Wi-Fi / 5G :</strong> protocole <strong>ARQ / HARQ</strong> (acquittement L2 et retransmission locale rapide de la trame).
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">L3 Réseau (IPv4 / ICMP)</td>
                <td className="py-3 px-4">
                  <strong>IPv4 Header Checksum (RFC 1071)</strong> sur les 20 octets d’en-tête + <strong>Minuteur RFC 791 (30s)</strong> pour détecter les fragments manquants.
                </td>
                <td className="py-3 px-4">
                  <strong>Aucune retransmission en L3 :</strong> le paquet corrompu ou incomplet est purgé. Signale l’échec via <strong>ICMP Type 11 Code 1</strong> (timeout réassemblage) ou évite la fragmentation avec <strong>PMTUD (DF=1 + ICMP Type 3 Code 4)</strong>.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">L4 Transport (TCP / UDP)</td>
                <td className="py-3 px-4">
                  <strong>Checksum TCP/UDP</strong> (inclut pseudo-en-tête IP + données) + <strong>Numéros de Séquence</strong> pour détecter pertes, doublons et désordre.
                </td>
                <td className="py-3 px-4">
                  <strong>TCP :</strong> réordonnancement en RAM + <strong>Fast Retransmit (3 Dup-ACK)</strong> + <strong>SACK (RFC 2018)</strong> (réémet uniquement les trous) + minuteur <strong>RTO</strong>.<br />
                  <strong>UDP :</strong> aucune correction (délègue à l’application, ex. QUIC / FEC applicatif).
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

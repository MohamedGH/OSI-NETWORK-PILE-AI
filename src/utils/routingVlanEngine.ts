/**
 * Switch L2, VLAN (IEEE 802.1Q), Router L3, Default Gateway & Hierarchical IPv4 Addressing Engine
 * Pure functional calculations for CAM/MAC switching, 802.1Q tagging, Longest Prefix Match (LPM), and CIDR.
 */

import {
  VlanDefinition,
  SwitchMacTableEntry,
  RoutingTableEntry,
  RoutingJourneyStep,
  RoutingScenarioId,
  HierarchicalIpAnalysis,
  NatMode,
  NatSessionEntry,
} from '../types/network';
import { clamp, padBinary } from './functional';

export const VLAN_DEFINITIONS: VlanDefinition[] = [
  {
    vlanId: 10,
    name: 'VLAN 10 · Comptabilité',
    subnetCidr: '192.168.10.0/24',
    gatewayIp: '192.168.10.1',
    gatewayMac: '00:1C:73:00:00:10',
    accentClass: 'sky',
  },
  {
    vlanId: 20,
    name: 'VLAN 20 · Ingénierie',
    subnetCidr: '192.168.20.0/24',
    gatewayIp: '192.168.20.1',
    gatewayMac: '00:1C:73:00:00:20',
    accentClass: 'amber',
  },
  {
    vlanId: 30,
    name: 'VLAN 30 · Serveurs DMZ',
    subnetCidr: '10.10.30.0/24',
    gatewayIp: '10.10.30.1',
    gatewayMac: '00:1C:73:00:00:30',
    accentClass: 'emerald',
  },
];

export const SWITCH_MAC_TABLE: SwitchMacTableEntry[] = [
  {
    mac: 'AA:11:22:33:44:01',
    port: 'Fa0/1',
    vlanId: 10,
    hostLabel: 'PC-Compta-1 (192.168.10.10)',
    mode: 'ACCESS',
  },
  {
    mac: 'AA:11:22:33:44:02',
    port: 'Fa0/2',
    vlanId: 10,
    hostLabel: 'PC-Compta-2 (192.168.10.20)',
    mode: 'ACCESS',
  },
  {
    mac: 'BB:11:22:33:44:03',
    port: 'Fa0/3',
    vlanId: 20,
    hostLabel: 'PC-Dev-1 (192.168.20.15)',
    mode: 'ACCESS',
  },
  {
    mac: 'CC:11:22:33:44:04',
    port: 'Fa0/4',
    vlanId: 30,
    hostLabel: 'Serveur-ERP (10.10.30.50)',
    mode: 'ACCESS',
  },
  {
    mac: '00:1C:73:00:00:10',
    port: 'Gi0/1 (Trunk 802.1Q)',
    vlanId: 10,
    hostLabel: 'Passerelle Routeur Gi0/0.10',
    mode: 'TRUNK_802_1Q',
  },
  {
    mac: '00:1C:73:00:00:20',
    port: 'Gi0/1 (Trunk 802.1Q)',
    vlanId: 20,
    hostLabel: 'Passerelle Routeur Gi0/0.20',
    mode: 'TRUNK_802_1Q',
  },
  {
    mac: '00:1C:73:00:00:30',
    port: 'Gi0/1 (Trunk 802.1Q)',
    vlanId: 30,
    hostLabel: 'Passerelle Routeur Gi0/0.30',
    mode: 'TRUNK_802_1Q',
  },
];

export const ROUTER_TABLE: RoutingTableEntry[] = [
  {
    destinationPrefix: '192.168.10.0',
    prefixLength: 24,
    maskDecimal: '255.255.255.0',
    nextHop: 'Direct (Connecté)',
    exitInterface: 'Gi0/0.10',
    vlanTag: 10,
    adminDistance: 0,
    metric: 0,
    protocol: 'CONNECTED',
  },
  {
    destinationPrefix: '192.168.20.0',
    prefixLength: 24,
    maskDecimal: '255.255.255.0',
    nextHop: 'Direct (Connecté)',
    exitInterface: 'Gi0/0.20',
    vlanTag: 20,
    adminDistance: 0,
    metric: 0,
    protocol: 'CONNECTED',
  },
  {
    destinationPrefix: '10.10.30.0',
    prefixLength: 24,
    maskDecimal: '255.255.255.0',
    nextHop: 'Direct (Connecté)',
    exitInterface: 'Gi0/0.30',
    vlanTag: 30,
    adminDistance: 0,
    metric: 0,
    protocol: 'CONNECTED',
  },
  {
    destinationPrefix: '10.10.0.0',
    prefixLength: 16,
    maskDecimal: '255.255.0.0',
    nextHop: '172.16.0.2',
    exitInterface: 'Gi0/1 (Campus)',
    adminDistance: 110,
    metric: 20,
    protocol: 'OSPF',
  },
  {
    destinationPrefix: '0.0.0.0',
    prefixLength: 0,
    maskDecimal: '0.0.0.0',
    nextHop: '203.0.113.1 (FAI)',
    exitInterface: 'Gi0/2 (WAN)',
    adminDistance: 20,
    metric: 100,
    protocol: 'BGP_DEFAULT',
  },
];

export interface AdminDistanceRefItem {
  readonly source: string;
  readonly defaultAd: number;
  readonly metricUnit: string;
  readonly reliabilityNote: string;
}

export const ADMINISTRATIVE_DISTANCE_REFERENCE: AdminDistanceRefItem[] = [
  {
    source: 'Interface Connectée (C)',
    defaultAd: 0,
    metricUnit: '0 (Direct)',
    reliabilityNote: 'Sous-réseau physique ou SVI directement porté par le routeur : fiabilité absolue.',
  },
  {
    source: 'Route Statique (S)',
    defaultAd: 1,
    metricUnit: '0 (ou N/A)',
    reliabilityNote: 'Saisie manuellement par l’administrateur (modifiable jusqu’à 254 pour faire une route flottante).',
  },
  {
    source: 'eBGP (BGP externe)',
    defaultAd: 20,
    metricUnit: 'AS-Path / MED',
    reliabilityNote: 'Routes apprises d’un autre Système Autonome (opérateur / FAI).',
  },
  {
    source: 'EIGRP (Interne)',
    defaultAd: 90,
    metricUnit: 'Bande passante + Délai',
    reliabilityNote: 'Protocole hybride avancé à convergence rapide.',
  },
  {
    source: 'OSPF (O)',
    defaultAd: 110,
    metricUnit: 'Coût = RefBW / Débit',
    reliabilityNote: 'État de lien (Dijkstra SPF) : plus le débit est élevé, plus la métrique est basse.',
  },
  {
    source: 'RIP (R)',
    defaultAd: 120,
    metricUnit: 'Nombre de sauts (max 15)',
    reliabilityNote: 'Vecteur de distance historique : ignore le débit des liens.',
  },
  {
    source: 'iBGP (BGP interne)',
    defaultAd: 200,
    metricUnit: 'Local-Pref / MED',
    reliabilityNote: 'Volontairement moins prioritaire qu’OSPF pour éviter les boucles internes.',
  },
];

export type TieBreakScenarioId =
  | 'PROTOCOL_AD_CONFLICT'
  | 'SAME_OSPF_METRIC'
  | 'ECMP_EQUAL_COST'
  | 'FLOATING_STATIC';

export interface TieBreakScenarioPreset {
  readonly id: TieBreakScenarioId;
  readonly label: string;
  readonly targetIp: string;
  readonly summaryFr: string;
  readonly entries: RoutingTableEntry[];
}

export const TIE_BREAK_SCENARIOS: TieBreakScenarioPreset[] = [
  {
    id: 'PROTOCOL_AD_CONFLICT',
    label: '1. Conflit de protocoles (AD gagne)',
    targetIp: '172.20.40.15',
    summaryFr:
      'Trois protocoles annoncent exactement le même préfixe 172.20.40.0/24. Même si RIP affiche une métrique de 1 (< 10 d’OSPF), la comparaison s’arrête à la Distance Administrative : la route Statique (AD 1) bat OSPF (AD 110) et RIP (AD 120).',
    entries: [
      {
        destinationPrefix: '172.20.40.0',
        prefixLength: 24,
        maskDecimal: '255.255.255.0',
        nextHop: '10.0.0.10 (Routeur RIP)',
        exitInterface: 'Gi0/3 (Ancien WAN)',
        adminDistance: 120,
        metric: 1,
        protocol: 'RIP',
        note: 'Métrique 1 faible mais AD 120 trop élevée',
      },
      {
        destinationPrefix: '172.20.40.0',
        prefixLength: 24,
        maskDecimal: '255.255.255.0',
        nextHop: '10.0.0.6 (Cœur OSPF)',
        exitInterface: 'Gi0/1 (Fibre 10G)',
        adminDistance: 110,
        metric: 10,
        protocol: 'OSPF',
        note: 'OSPF fiable (AD 110) mais battu par Statique',
      },
      {
        destinationPrefix: '172.20.40.0',
        prefixLength: 24,
        maskDecimal: '255.255.255.0',
        nextHop: '10.0.0.2 (Passerelle Statique)',
        exitInterface: 'Gi0/0 (Lien Direct)',
        adminDistance: 1,
        metric: 0,
        protocol: 'STATIC',
        note: 'Gagne par AD minimale (1 < 110 < 120)',
      },
    ],
  },
  {
    id: 'SAME_OSPF_METRIC',
    label: '2. Même AD OSPF (Métrique départage)',
    targetIp: '172.20.40.15',
    summaryFr:
      'Les deux routes proviennent du même protocole OSPF (même préfixe /24 et même AD = 110). En cas d’égalité d’AD, le routeur compare la métrique (coût) : le lien Fibre 10 Gbps (coût 10) bat le lien secours 1 Gbps (coût 100).',
    entries: [
      {
        destinationPrefix: '172.20.40.0',
        prefixLength: 24,
        maskDecimal: '255.255.255.0',
        nextHop: '10.0.2.2 (Lien Secours 1G)',
        exitInterface: 'Gi0/2',
        adminDistance: 110,
        metric: 100,
        protocol: 'OSPF',
        note: 'Même AD 110, mais coût OSPF 100 plus lent',
      },
      {
        destinationPrefix: '172.20.40.0',
        prefixLength: 24,
        maskDecimal: '255.255.255.0',
        nextHop: '10.0.1.2 (Lien Fibre 10G)',
        exitInterface: 'Gi0/1',
        adminDistance: 110,
        metric: 10,
        protocol: 'OSPF',
        note: 'Gagne à AD égale grâce à la métrique la plus basse (10 < 100)',
      },
    ],
  },
  {
    id: 'ECMP_EQUAL_COST',
    label: '3. Égalité Totale (ECMP Load-Balancing)',
    targetIp: '172.20.40.15',
    summaryFr:
      'Même préfixe (/24), même Distance Administrative (110) et même métrique (20). Aucun chemin ne domine : le routeur installe les deux routes simultanément dans sa table FIB (ECMP) et répartit les flux (hachage 5-tuple) sans créer de désordre.',
    entries: [
      {
        destinationPrefix: '172.20.40.0',
        prefixLength: 24,
        maskDecimal: '255.255.255.0',
        nextHop: '10.0.1.2 (Lien A 10G)',
        exitInterface: 'Gi0/1',
        adminDistance: 110,
        metric: 20,
        protocol: 'OSPF',
        note: 'Actif en parallèle (ECMP Flux #1)',
      },
      {
        destinationPrefix: '172.20.40.0',
        prefixLength: 24,
        maskDecimal: '255.255.255.0',
        nextHop: '10.0.2.2 (Lien B 10G)',
        exitInterface: 'Gi0/2',
        adminDistance: 110,
        metric: 20,
        protocol: 'OSPF',
        note: 'Actif en parallèle (ECMP Flux #2)',
      },
    ],
  },
  {
    id: 'FLOATING_STATIC',
    label: '4. Route Statique Flottante (Backup AD 200)',
    targetIp: '172.20.40.15',
    summaryFr:
      'Une route statique classique (AD 1) écraserait toujours OSPF (AD 110). En réglant manuellement son AD à 200 (route flottante), elle reste cachée en secours derrière OSPF tant que la fibre principale est active, et bascule automatiquement en cas de panne OSPF.',
    entries: [
      {
        destinationPrefix: '172.20.40.0',
        prefixLength: 24,
        maskDecimal: '255.255.255.0',
        nextHop: '10.0.1.2 (Fibre Primaire OSPF)',
        exitInterface: 'Gi0/1',
        adminDistance: 110,
        metric: 50,
        protocol: 'OSPF',
        note: 'Active en temps normal (AD 110 < 200)',
      },
      {
        destinationPrefix: '172.20.40.0',
        prefixLength: 24,
        maskDecimal: '255.255.255.0',
        nextHop: '198.51.100.2 (Tunnel 4G/Backup)',
        exitInterface: 'Tun0',
        adminDistance: 200,
        metric: 0,
        protocol: 'STATIC',
        note: 'Route flottante (AD relevée à 200) en veille passive',
      },
    ],
  },
];

export const getRoutingScenarioSteps = (scenario: RoutingScenarioId): RoutingJourneyStep[] => {
  if (scenario === 'SAME_VLAN_SWITCH') {
    return [
      {
        stepNumber: 1,
        equipment: 'PC-Compta-1 (Source)',
        osiLayer: 3,
        actionTitle: 'Test du masque /24 : Même sous-réseau détecté',
        explanationFr:
          'PC-Compta-1 (192.168.10.10/24) compare son préfixe avec la cible 192.168.10.20. Les 24 premiers bits sont identiques : la destination est locale. Il n’utilise PAS sa passerelle par défaut.',
        frameSummary: {
          srcMac: 'AA:11:22:33:44:01',
          dstMac: 'AA:11:22:33:44:02',
          vlanTag8021q: 'Non étiqueté (Port Access VLAN 10)',
          srcIp: '192.168.10.10',
          dstIp: '192.168.10.20',
          ttl: 64,
        },
      },
      {
        stepNumber: 2,
        equipment: 'Switch L2 (Port Fa0/1 -> Fa0/2)',
        osiLayer: 2,
        actionTitle: 'Commutation matérielle sur Table MAC (CAM)',
        explanationFr:
          'Le Switch lit uniquement l’adresse MAC de destination (AA:11:22:33:44:02) et vérifie que le port Fa0/2 appartient au même VLAN 10. Il transfère la trame sans toucher aux adresses IP ni au TTL.',
        frameSummary: {
          srcMac: 'AA:11:22:33:44:01',
          dstMac: 'AA:11:22:33:44:02',
          vlanTag8021q: 'VLAN 10 interne (isolé des VLAN 20 et 30)',
          srcIp: '192.168.10.10',
          dstIp: '192.168.10.20',
          ttl: 64,
        },
      },
      {
        stepNumber: 3,
        equipment: 'PC-Compta-2 (Destination)',
        osiLayer: 2,
        actionTitle: 'Livraison directe sans passage par le Routeur',
        explanationFr:
          'PC-Compta-2 vérifie le FCS CRC32 de la trame, valide sa propre adresse MAC et remonte le paquet IP à sa pile TCP/IP. Le routeur n’a jamais été sollicité.',
        frameSummary: {
          srcMac: 'AA:11:22:33:44:01',
          dstMac: 'AA:11:22:33:44:02',
          vlanTag8021q: 'Non étiqueté (Port Access VLAN 10)',
          srcIp: '192.168.10.10',
          dstIp: '192.168.10.20',
          ttl: 64,
        },
      },
    ];
  }

  if (scenario === 'INTER_VLAN_ROUTER') {
    return [
      {
        stepNumber: 1,
        equipment: 'PC-Compta-1 (VLAN 10)',
        osiLayer: 3,
        actionTitle: 'Réseau distant -> Envoi vers la Passerelle (Gateway)',
        explanationFr:
          'La cible 10.10.30.50 est hors du préfixe 192.168.10.0/24. PC-Compta-1 conserve l’IP finale 10.10.30.50, mais met comme MAC de destination celle de sa PASSERELLE par défaut (192.168.10.1 -> 00:1C:73:00:00:10).',
        frameSummary: {
          srcMac: 'AA:11:22:33:44:01',
          dstMac: '00:1C:73:00:00:10 (Passerelle)',
          vlanTag8021q: 'Non étiqueté (Access VLAN 10)',
          srcIp: '192.168.10.10',
          dstIp: '10.10.30.50',
          ttl: 64,
        },
      },
      {
        stepNumber: 2,
        equipment: 'Switch L2 -> Lien Trunk Gi0/1 (IEEE 802.1Q)',
        osiLayer: 2,
        actionTitle: 'Insertion du Tag IEEE 802.1Q (VID = 10)',
        explanationFr:
          'Le Switch ne peut pas faire communiquer le VLAN 10 et le VLAN 30 directement (isolation L2). Il ajoute une étiquette 802.1Q de 4 octets (TPID 0x8100, VID=10) et envoie la trame sur le port Trunk vers le Routeur.',
        frameSummary: {
          srcMac: 'AA:11:22:33:44:01',
          dstMac: '00:1C:73:00:00:10 (Passerelle)',
          vlanTag8021q: '0x8100 · VID = 10 (Trunk 802.1Q)',
          srcIp: '192.168.10.10',
          dstIp: '10.10.30.50',
          ttl: 64,
        },
      },
      {
        stepNumber: 3,
        equipment: 'Routeur L3 (Router-on-a-Stick)',
        osiLayer: 3,
        actionTitle: 'Routage Inter-VLAN, Décrément TTL & Réécriture MAC',
        explanationFr:
          'Le Routeur retire le tag VLAN 10, consulte sa table de routage (10.10.30.0/24 -> Gi0/0.30), décrémente le TTL (64 -> 63), réécrit les MAC (Src = Passerelle VLAN 30, Dst = Serveur-ERP) et appose le tag VLAN 30.',
        frameSummary: {
          srcMac: '00:1C:73:00:00:30 (Routeur .30)',
          dstMac: 'CC:11:22:33:44:04 (Serveur)',
          vlanTag8021q: '0x8100 · VID = 30 (Trunk 802.1Q)',
          srcIp: '192.168.10.10',
          dstIp: '10.10.30.50',
          ttl: 63,
        },
      },
      {
        stepNumber: 4,
        equipment: 'Switch L2 (Port Fa0/4) -> Serveur-ERP',
        osiLayer: 2,
        actionTitle: 'Retrait du Tag 802.1Q & Livraison VLAN 30',
        explanationFr:
          'Le Switch reçoit la trame taguée VID=30 sur son Trunk, retire l’étiquette 802.1Q avant la sortie sur le port Access Fa0/4 et livre le paquet au Serveur-ERP.',
        frameSummary: {
          srcMac: '00:1C:73:00:00:30',
          dstMac: 'CC:11:22:33:44:04',
          vlanTag8021q: 'Tag retiré (Access VLAN 30)',
          srcIp: '192.168.10.10',
          dstIp: '10.10.30.50',
          ttl: 63,
        },
      },
    ];
  }

  if (scenario === 'L3_SWITCH_SVI') {
    return [
      {
        stepNumber: 1,
        equipment: 'PC-Compta-1 (VLAN 10 · Access Fa0/1)',
        osiLayer: 3,
        actionTitle: 'Envoi vers la passerelle SVI Vlan10 du Switch L3',
        explanationFr:
          'PC-Compta-1 (192.168.10.10/24) veut joindre Serveur-ERP (10.10.30.50/24). Le masque /24 diffère : il adresse la trame L2 à sa passerelle 192.168.10.1, portée directement par l’interface virtuelle SVI Vlan10 du Switch de Niveau 3.',
        frameSummary: {
          srcMac: 'AA:11:22:33:44:01',
          dstMac: '00:1C:73:00:00:10 (SVI Vlan10)',
          vlanTag8021q: 'Access VLAN 10 (entrée directe sur Switch L3)',
          srcIp: '192.168.10.10',
          dstIp: '10.10.30.50',
          ttl: 64,
        },
      },
      {
        stepNumber: 2,
        equipment: 'Switch Niveau 3 (ASIC Matériel · TCAM + FIB)',
        osiLayer: 3,
        actionTitle: 'Routage inter-VLAN interne à débit filaire (sans câble Trunk externe)',
        explanationFr:
          'Contrairement au Switch L2 + Routeur externe, le Switch L3 possède sa propre table de routage en puce ASIC (TCAM). Il route en interne de SVI Vlan10 vers SVI Vlan30 en ~1 µs, décrémente le TTL (64 -> 63) et réécrit les MAC sans sortir sur aucun lien Trunk.',
        frameSummary: {
          srcMac: '00:1C:73:00:00:30 (SVI Vlan30)',
          dstMac: 'CC:11:22:33:44:04 (Serveur-ERP)',
          vlanTag8021q: 'Routage ASIC interne : SVI Vlan10 -> SVI Vlan30',
          srcIp: '192.168.10.10',
          dstIp: '10.10.30.50',
          ttl: 63,
        },
      },
      {
        stepNumber: 3,
        equipment: 'Port Access Fa0/4 -> Serveur-ERP (VLAN 30)',
        osiLayer: 2,
        actionTitle: 'Commutation L2 finale vers le Serveur-ERP à pleine vitesse',
        explanationFr:
          'Le moteur L2 du même Switch L3 consulte sa table CAM (CC:11:22:33:44:04 -> Fa0/4, VLAN 30) et sort la trame directement vers le serveur. Débit maximal garanti (ex. 10/40/100 Gbps sans goulot Router-on-a-Stick).',
        frameSummary: {
          srcMac: '00:1C:73:00:00:30 (SVI Vlan30)',
          dstMac: 'CC:11:22:33:44:04 (Serveur-ERP)',
          vlanTag8021q: 'Access VLAN 30 (livraison directe)',
          srcIp: '192.168.10.10',
          dstIp: '10.10.30.50',
          ttl: 63,
        },
      },
    ];
  }

  if (scenario === 'NAT_PAT_TRANSLATION') {
    return [
      {
        stepNumber: 1,
        equipment: 'PC-Compta-1 (LAN Privé RFC 1918)',
        osiLayer: 3,
        actionTitle: 'Paquet sortant avec IP privée (192.168.10.10:51000)',
        explanationFr:
          'PC-Compta-1 génère une requête HTTPS vers 8.8.8.8:443 avec son IP privée 192.168.10.10 et le port source 51000. Comme 192.168.10.10 n’est pas routable sur Internet, il envoie la trame à sa passerelle.',
        frameSummary: {
          srcMac: 'AA:11:22:33:44:01',
          dstMac: '00:1C:73:00:00:10 (Passerelle)',
          vlanTag8021q: 'Access VLAN 10 -> Trunk VID=10',
          srcIp: '192.168.10.10 :51000',
          dstIp: '8.8.8.8 :443',
          ttl: 64,
        },
      },
      {
        stepNumber: 2,
        equipment: 'Routeur NAT / PAT (Bordure WAN)',
        osiLayer: 4,
        actionTitle: 'Translation PAT (SNAT + Port) : 192.168.10.10:51000 → 203.0.113.45:40001',
        explanationFr:
          'Le routeur remplace l’IP source privée par son IP publique unique (203.0.113.45) et assigne un port externe libre (40001), enregistre la correspondance dans sa table PAT, décrémente le TTL et recalcule les checksums IP/TCP.',
        frameSummary: {
          srcMac: '00:1C:73:FF:00:02 (WAN)',
          dstMac: 'DE:AD:BE:EF:00:01 (FAI)',
          vlanTag8021q: 'Table PAT : 192.168.10.10:51000 ↔ :40001',
          srcIp: '203.0.113.45 :40001',
          dstIp: '8.8.8.8 :443',
          ttl: 63,
        },
      },
      {
        stepNumber: 3,
        equipment: 'Retour Internet → Routeur NAT / PAT → PC-Compta-1',
        osiLayer: 4,
        actionTitle: 'Dé-translation inverse via le port 40001 de la table PAT',
        explanationFr:
          'Le serveur 8.8.8.8 répond à 203.0.113.45:40001. Le routeur retrouve 40001 dans sa table PAT, réécrit l’IP et le port destination vers 192.168.10.10:51000 et livre la réponse au bon PC interne.',
        frameSummary: {
          srcMac: '00:1C:73:00:00:10 (Passerelle)',
          dstMac: 'AA:11:22:33:44:01 (PC-Compta-1)',
          vlanTag8021q: 'Lookup PAT :40001 → 192.168.10.10:51000',
          srcIp: '8.8.8.8 :443',
          dstIp: '192.168.10.10 :51000',
          ttl: 56,
        },
      },
    ];
  }

  // EXTERNAL_GATEWAY
  return [
    {
      stepNumber: 1,
      equipment: 'PC-Compta-1 (VLAN 10)',
      osiLayer: 3,
      actionTitle: 'Destination Internet (8.8.8.8) -> Vers la Passerelle',
      explanationFr:
        '8.8.8.8 est à l’extérieur du LAN 192.168.10.0/24. Le PC remet la trame à sa passerelle locale (192.168.10.1). L’adresse IP de destination reste toujours 8.8.8.8 de bout en bout.',
      frameSummary: {
        srcMac: 'AA:11:22:33:44:01',
        dstMac: '00:1C:73:00:00:10 (Passerelle)',
        vlanTag8021q: 'Access VLAN 10 -> Trunk VID=10',
        srcIp: '192.168.10.10',
        dstIp: '8.8.8.8',
        ttl: 64,
      },
    },
    {
      stepNumber: 2,
      equipment: 'Routeur L3 (Passerelle d’entreprise)',
      osiLayer: 3,
      actionTitle: 'Route par défaut 0.0.0.0/0 (Gateway of Last Resort)',
      explanationFr:
        'Aucun préfixe /24 ou /16 ne correspond à 8.8.8.8. Le Routeur applique la route par défaut 0.0.0.0/0 vers le routeur FAI (203.0.113.1), décrémente le TTL (64 -> 63) et applique souvent du NAT source.',
      frameSummary: {
        srcMac: '00:1C:73:FF:00:02 (WAN)',
        dstMac: 'DE:AD:BE:EF:00:01 (Routeur FAI)',
        vlanTag8021q: 'Interface WAN Gi0/2',
        srcIp: '203.0.113.45 (après NAT) / 192.168.10.10',
        dstIp: '8.8.8.8',
        ttl: 63,
      },
    },
  ];
};

// ========================================================
// NAT & PAT (NAPT / Overload / Port Forwarding) Engine
// ========================================================

export const PUBLIC_WAN_IP = '203.0.113.45';

export const createInitialNatSessions = (): NatSessionEntry[] => [
  {
    id: 'nat-1',
    mode: 'PAT_OVERLOAD',
    protocol: 'TCP',
    internalIp: '192.168.10.10',
    internalPort: 51000,
    translatedPublicIp: PUBLIC_WAN_IP,
    translatedPublicPort: 40001,
    remoteIp: '8.8.8.8',
    remotePort: 443,
    hostLabel: 'PC-Compta-1',
    direction: 'OUTBOUND_SNAT',
  },
  {
    id: 'nat-2',
    mode: 'PAT_OVERLOAD',
    protocol: 'TCP',
    internalIp: '192.168.10.20',
    internalPort: 51000,
    translatedPublicIp: PUBLIC_WAN_IP,
    translatedPublicPort: 40002,
    remoteIp: '8.8.8.8',
    remotePort: 443,
    hostLabel: 'PC-Compta-2',
    direction: 'OUTBOUND_SNAT',
  },
  {
    id: 'nat-dnat-1',
    mode: 'PORT_FORWARD_DNAT',
    protocol: 'TCP',
    internalIp: '10.10.30.50',
    internalPort: 443,
    translatedPublicIp: PUBLIC_WAN_IP,
    translatedPublicPort: 8443,
    remoteIp: 'Client Internet',
    remotePort: 59214,
    hostLabel: 'Serveur-ERP (DMZ)',
    direction: 'INBOUND_DNAT',
  },
];

export const addPatSession = (
  sessions: NatSessionEntry[],
  hostLabel: string,
  internalIp: string,
  internalPort: number,
  remoteIp = '1.1.1.1',
  remotePort = 443,
  mode: NatMode = 'PAT_OVERLOAD'
): NatSessionEntry[] => {
  const usedPublicPorts = new Set(sessions.map(s => s.translatedPublicPort));
  let nextPublicPort = 40001;
  while (usedPublicPorts.has(nextPublicPort)) {
    nextPublicPort++;
  }

  const translatedPublicIp =
    mode === 'STATIC_NAT'
      ? internalIp === '192.168.10.10'
        ? '203.0.113.46'
        : internalIp === '192.168.10.20'
        ? '203.0.113.47'
        : '203.0.113.48'
      : PUBLIC_WAN_IP;

  const translatedPublicPort = mode === 'STATIC_NAT' ? internalPort : nextPublicPort;

  const nextEntry: NatSessionEntry = {
    id: `nat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    mode,
    protocol: 'TCP',
    internalIp,
    internalPort,
    translatedPublicIp,
    translatedPublicPort,
    remoteIp,
    remotePort,
    hostLabel,
    direction: 'OUTBOUND_SNAT',
  };

  return [...sessions.slice(-7), nextEntry];
};

// ========================================================
// Hierarchical IPv4 & Longest Prefix Match Utilities
// ========================================================

export const ipToUint32 = (ip: string): number | null => {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    result = ((result << 8) | n) >>> 0;
  }
  return result;
};

export const uint32ToIp = (num: number): string =>
  [
    (num >>> 24) & 0xff,
    (num >>> 16) & 0xff,
    (num >>> 8) & 0xff,
    num & 0xff,
  ].join('.');

export const analyzeHierarchicalIp = (ipStr: string, prefixLen: number): HierarchicalIpAnalysis => {
  const safePrefix = clamp(Math.round(prefixLen), 8, 30);
  const ipNum = ipToUint32(ipStr) ?? (ipToUint32('192.168.10.42') as number);
  const maskNum = safePrefix === 0 ? 0 : (0xffffffff << (32 - safePrefix)) >>> 0;
  const networkNum = (ipNum & maskNum) >>> 0;
  const broadcastNum = (networkNum | (~maskNum >>> 0)) >>> 0;
  const hostBits = 32 - safePrefix;
  const usableHostCount = Math.max(0, Math.pow(2, hostBits) - 2);

  return {
    ipAddress: uint32ToIp(ipNum),
    prefixLength: safePrefix,
    subnetMask: uint32ToIp(maskNum),
    networkAddress: uint32ToIp(networkNum),
    broadcastAddress: uint32ToIp(broadcastNum),
    firstUsableHost: uint32ToIp((networkNum + 1) >>> 0),
    lastUsableHost: uint32ToIp((broadcastNum - 1) >>> 0),
    usableHostCount,
    ipBinary32: padBinary(ipNum, 32),
    networkBitsCount: safePrefix,
    hostBitsCount: hostBits,
  };
};

/**
 * Compares two matching routes using router precedence:
 * 1) Longest Prefix Match (highest prefixLength)
 * 2) Lowest Administrative Distance (protocol trust)
 * 3) Lowest Metric (path cost)
 */
const compareRoutePriority = (a: RoutingTableEntry, b: RoutingTableEntry): number => {
  if (a.prefixLength !== b.prefixLength) return b.prefixLength - a.prefixLength;
  if (a.adminDistance !== b.adminDistance) return a.adminDistance - b.adminDistance;
  return a.metric - b.metric;
};

/**
 * Finds the winning route using LPM -> Administrative Distance -> Metric
 */
export const findLongestPrefixMatch = (
  targetIpStr: string,
  table: RoutingTableEntry[] = ROUTER_TABLE
): RoutingTableEntry | null => {
  const targetNum = ipToUint32(targetIpStr);
  if (targetNum === null) return null;

  const matching: RoutingTableEntry[] = [];

  for (const entry of table) {
    const netNum = ipToUint32(entry.destinationPrefix);
    if (netNum === null) continue;
    const maskNum = entry.prefixLength === 0 ? 0 : (0xffffffff << (32 - entry.prefixLength)) >>> 0;
    if (((targetNum & maskNum) >>> 0) === ((netNum & maskNum) >>> 0)) {
      matching.push(entry);
    }
  }

  if (matching.length === 0) return null;
  matching.sort(compareRoutePriority);
  return matching[0];
};

export interface RoutingLookupCandidate {
  readonly entry: RoutingTableEntry;
  readonly maskedTargetIp: string;
  readonly matches: boolean;
  readonly isWinner: boolean;
}

export type TieBreakCriterion = 'NONE' | 'LPM_ONLY' | 'ADMIN_DISTANCE' | 'METRIC' | 'ECMP';

export interface RoutingLookupEvaluation {
  readonly validIp: boolean;
  readonly normalizedIp: string;
  readonly candidates: RoutingLookupCandidate[];
  readonly winningRoute: RoutingTableEntry | null;
  readonly winningRoutes: RoutingTableEntry[];
  readonly matchingCount: number;
  readonly tieBreakCriterion: TieBreakCriterion;
  readonly isEcmp: boolean;
}

/**
 * Evaluates every routing table entry against a destination IP:
 * bitwise AND match + LPM + Administrative Distance + Metric + ECMP detection.
 */
export const evaluateRoutingTableLookup = (
  targetIpStr: string,
  table: RoutingTableEntry[] = ROUTER_TABLE
): RoutingLookupEvaluation => {
  const targetNum = ipToUint32(targetIpStr);
  if (targetNum === null) {
    return {
      validIp: false,
      normalizedIp: targetIpStr,
      candidates: table.map(entry => ({
        entry,
        maskedTargetIp: 'IP invalide',
        matches: false,
        isWinner: false,
      })),
      winningRoute: null,
      winningRoutes: [],
      matchingCount: 0,
      tieBreakCriterion: 'NONE',
      isEcmp: false,
    };
  }

  const winningRoute = findLongestPrefixMatch(targetIpStr, table);

  const matchingEntries = table.filter(entry => {
    const netNum = ipToUint32(entry.destinationPrefix) ?? 0;
    const maskNum = entry.prefixLength === 0 ? 0 : (0xffffffff << (32 - entry.prefixLength)) >>> 0;
    return ((targetNum & maskNum) >>> 0) === ((netNum & maskNum) >>> 0);
  });

  const winningRoutes =
    winningRoute === null
      ? []
      : matchingEntries.filter(
          entry =>
            entry.prefixLength === winningRoute.prefixLength &&
            entry.adminDistance === winningRoute.adminDistance &&
            entry.metric === winningRoute.metric
        );

  const isEcmp = winningRoutes.length > 1;

  let tieBreakCriterion: TieBreakCriterion = 'NONE';
  if (winningRoute !== null) {
    const sameMaxPrefix = matchingEntries.filter(e => e.prefixLength === winningRoute.prefixLength);
    if (isEcmp) {
      tieBreakCriterion = 'ECMP';
    } else if (sameMaxPrefix.length > 1) {
      const sameBestAd = sameMaxPrefix.filter(e => e.adminDistance === winningRoute.adminDistance);
      tieBreakCriterion = sameBestAd.length > 1 ? 'METRIC' : 'ADMIN_DISTANCE';
    } else {
      tieBreakCriterion = 'LPM_ONLY';
    }
  }

  const candidates: RoutingLookupCandidate[] = table.map(entry => {
    const netNum = ipToUint32(entry.destinationPrefix) ?? 0;
    const maskNum = entry.prefixLength === 0 ? 0 : (0xffffffff << (32 - entry.prefixLength)) >>> 0;
    const maskedTargetNum = (targetNum & maskNum) >>> 0;
    const matches = maskedTargetNum === ((netNum & maskNum) >>> 0);
    const isWinner =
      matches &&
      winningRoute !== null &&
      entry.prefixLength === winningRoute.prefixLength &&
      entry.adminDistance === winningRoute.adminDistance &&
      entry.metric === winningRoute.metric;

    return {
      entry,
      maskedTargetIp: uint32ToIp(maskedTargetNum),
      matches,
      isWinner,
    };
  });

  return {
    validIp: true,
    normalizedIp: uint32ToIp(targetNum),
    candidates,
    winningRoute,
    winningRoutes,
    matchingCount: matchingEntries.length,
    tieBreakCriterion,
    isEcmp,
  };
};

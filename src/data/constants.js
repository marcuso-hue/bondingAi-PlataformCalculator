export const TIERS = [
  { id:"T1", label:"Tier 1", cost:448.614,  price:897.228  },
  { id:"T2", label:"Tier 2", cost:0,        price:0        },
  { id:"T3", label:"Tier 3", cost:0,        price:0        },
];

export const AZURE_BREAKDOWN = [
  { item:"Key Vault",              cost:3.18,   price:6.36   },
  { item:"Azure PostgreSQL DB",    cost:150.89, price:301.78 },
  { item:"Storage Accounts",       cost:19.444, price:38.888 },
  { item:"App Service (P1V3)",     cost:124.1,  price:248.2  },
  { item:"Virtual Network",        cost:4,      price:8      },
  { item:"VPN Gateway (VpnGw2)",   cost:147,    price:294    },
];

export const VM_LEVELS = [
  { id:"L1", machine:"g2-standard-8",  cpu:"8 vCPUs",  mem:"32 GB",  gpu:"1× NVIDIA L4", vram:"24 GB", cost:624.15,  price:1248.3,   users:8   },
  { id:"L2", machine:"g2-standard-16", cpu:"16 vCPUs", mem:"64 GB",  gpu:"1× NVIDIA L4", vram:"24 GB", cost:838.46,  price:1676.92,  users:16  },
  { id:"L3", machine:"g2-standard-32", cpu:"32 vCPUs", mem:"128 GB", gpu:"1× NVIDIA L4", vram:"24 GB", cost:1267.09, price:2534.18,  users:32  },
  { id:"L4", machine:"g2-standard-24", cpu:"24 vCPUs", mem:"96 GB",  gpu:"2× NVIDIA L4", vram:"48 GB", cost:1461.61, price:2923.22,  users:40  },
  { id:"L5", machine:"a2-highgpu-1g",  cpu:"12 vCPUs", mem:"85 GB",  gpu:"1× A100",      vram:"40 GB", cost:2682.57, price:5365.14,  users:140 },
  { id:"L6", machine:"a2-ultragpu-1g", cpu:"12 vCPUs", mem:"170 GB", gpu:"1× A100",      vram:"80 GB", cost:3701.22, price:7402.44,  users:180 },
  { id:"L7", machine:"a3-ultragpu-1g", cpu:"26 vCPUs", mem:"234 GB", gpu:"1× H100",      vram:"80 GB", cost:8075.71, price:16151.42, users:220 },
];

export const WORKOS     = { cost:125,      price:250      };
export const DIRSYNC    = { cost:125,      price:250      };
export const ONBOARDING = { cost:19965.06, price:19965.06 };

export const DR_RATE = 5.2011;

// Lucro Presumido (BRL) — applied on Gross Revenue
export const LP = {
  iss:    0.02,
  pis:    0.0065,
  cofins: 0.03,
  csll:   0.01,
  irrf:   0.015,
};

import type { DistrictInfo } from '../types/contract';

export const DEFAULT_DISTRICT_ID = 'dhule';

export const DISTRICTS: DistrictInfo[] = [
  {
    id: 'dhule',
    name: 'Dhule',
    state: 'Maharashtra',
    lat: 20.9042,
    lon: 74.7749,
    kvkName: 'KVK Dhule',
  },
  {
    id: 'nashik',
    name: 'Nashik',
    state: 'Maharashtra',
    lat: 19.9975,
    lon: 73.7898,
    kvkName: 'KVK Nashik / Yashwantrao Chavan',
  },
  {
    id: 'latur',
    name: 'Latur',
    state: 'Maharashtra',
    lat: 18.4088,
    lon: 76.5604,
    kvkName: 'KVK Manjra Latur',
  },
  {
    id: 'jalgaon',
    name: 'Jalgaon',
    state: 'Maharashtra',
    lat: 21.0077,
    lon: 75.5626,
    kvkName: 'KVK Jalgaon (Mamurabad)',
  },
  {
    id: 'nandurbar',
    name: 'Nandurbar',
    state: 'Maharashtra',
    lat: 21.3662,
    lon: 74.2405,
    kvkName: 'KVK Nandurbar (Kolde)',
  },
  {
    id: 'ahmednagar',
    name: 'Ahmednagar',
    state: 'Maharashtra',
    lat: 19.0948,
    lon: 74.748,
    kvkName: 'KVK Babhaleshwar (Ahmednagar)',
  },
  {
    id: 'pune',
    name: 'Pune',
    state: 'Maharashtra',
    lat: 18.5204,
    lon: 73.8567,
    kvkName: 'KVK Baramati (Pune)',
  },
  {
    id: 'solapur',
    name: 'Solapur',
    state: 'Maharashtra',
    lat: 17.6599,
    lon: 75.9064,
    kvkName: 'KVK Solapur (Khed)',
  },
  {
    id: 'satara',
    name: 'Satara',
    state: 'Maharashtra',
    lat: 17.6805,
    lon: 74.0183,
    kvkName: 'KVK Borgaon (Satara)',
  },
  {
    id: 'sangli',
    name: 'Sangli',
    state: 'Maharashtra',
    lat: 16.8524,
    lon: 74.5815,
    kvkName: 'KVK Kanchanpur (Sangli)',
  },
  {
    id: 'kolhapur',
    name: 'Kolhapur',
    state: 'Maharashtra',
    lat: 16.705,
    lon: 74.2433,
    kvkName: 'KVK Talsande (Kolhapur)',
  },
  {
    id: 'chhatrapati-sambhajinagar',
    name: 'Chhatrapati Sambhajinagar (Aurangabad)',
    state: 'Maharashtra',
    lat: 19.8762,
    lon: 75.3433,
    kvkName: 'KVK Chhatrapati Sambhajinagar (Paithan Road)',
  },
  {
    id: 'jalna',
    name: 'Jalna',
    state: 'Maharashtra',
    lat: 19.8347,
    lon: 75.8816,
    kvkName: 'KVK Kharpudi (Jalna)',
  },
  {
    id: 'parbhani',
    name: 'Parbhani',
    state: 'Maharashtra',
    lat: 19.2608,
    lon: 76.7748,
    kvkName: 'KVK Parbhani (VNMKV)',
  },
  {
    id: 'nanded',
    name: 'Nanded',
    state: 'Maharashtra',
    lat: 19.1383,
    lon: 77.321,
    kvkName: 'KVK Sagroli (Nanded)',
  },
  {
    id: 'beed',
    name: 'Beed',
    state: 'Maharashtra',
    lat: 18.9891,
    lon: 75.7601,
    kvkName: 'KVK Ambajogai (Beed)',
  },
  {
    id: 'amravati',
    name: 'Amravati',
    state: 'Maharashtra',
    lat: 20.932,
    lon: 77.7523,
    kvkName: 'KVK Durgapur (Amravati)',
  },
  {
    id: 'akola',
    name: 'Akola',
    state: 'Maharashtra',
    lat: 20.7002,
    lon: 77.0082,
    kvkName: 'KVK Akola (Dr. PDKV)',
  },
  {
    id: 'buldhana',
    name: 'Buldhana',
    state: 'Maharashtra',
    lat: 20.5292,
    lon: 76.1842,
    kvkName: 'KVK Jalgaon Jamod (Buldhana)',
  },
  {
    id: 'yavatmal',
    name: 'Yavatmal',
    state: 'Maharashtra',
    lat: 20.3888,
    lon: 78.1204,
    kvkName: 'KVK Yavatmal (Waghapur)',
  },
  {
    id: 'nagpur',
    name: 'Nagpur',
    state: 'Maharashtra',
    lat: 21.1458,
    lon: 79.0882,
    kvkName: 'KVK Nagpur (ICAR-CICR)',
  },
  {
    id: 'wardha',
    name: 'Wardha',
    state: 'Maharashtra',
    lat: 20.7453,
    lon: 78.6022,
    kvkName: 'KVK Selsura (Wardha)',
  },
  {
    id: 'burhanpur',
    name: 'Burhanpur',
    state: 'Madhya Pradesh',
    lat: 21.3145,
    lon: 76.218,
    kvkName: 'KVK Burhanpur',
  },
  {
    id: 'belagavi',
    name: 'Belagavi',
    state: 'Karnataka',
    lat: 15.8497,
    lon: 74.4977,
    kvkName: 'KVK Tukkanatti (Belagavi)',
  },
  {
    id: 'tapi',
    name: 'Tapi (Vyara)',
    state: 'Gujarat',
    lat: 21.1117,
    lon: 73.3944,
    kvkName: 'KVK Vyara (Tapi)',
  },
];

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Computes great-circle distance in kilometers between two coordinates. */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const rLat1 = toRadians(lat1);
  const rLat2 = toRadians(lat2);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function getDistrictById(id: string): DistrictInfo {
  return (
    DISTRICTS.find((district) => district.id === id) ??
    DISTRICTS.find((district) => district.id === DEFAULT_DISTRICT_ID) ??
    DISTRICTS[0]
  );
}

/** Finds the closest agricultural district to the provided coordinates using Haversine distance. */
export function findNearestDistrict(lat: number, lon: number): DistrictInfo {
  const fallback = getDistrictById(DEFAULT_DISTRICT_ID);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return fallback;
  }

  let nearest = fallback;
  let minDistance = Infinity;

  for (const district of DISTRICTS) {
    const distance = haversineDistanceKm(lat, lon, district.lat, district.lon);
    if (distance < minDistance) {
      minDistance = distance;
      nearest = district;
    }
  }

  return nearest;
}

import { Capacitor, registerPlugin } from "@capacitor/core";

const MockLocation = registerPlugin("MockLocation");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const getCurrentLocation = async ({ openSettings = true } = {}) => {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
    let result = await MockLocation.checkMockLocation();

    // GPS HP belum aktif
    if (result.locationEnabled === false) {
      if (openSettings) {
        await MockLocation.openLocationSettings();

        const error = new Error(
          "Location HP belum aktif. Aktifkan GPS, lalu kembali ke aplikasi.",
        );
        error.code = "GPS_OFF";
        throw error;
      }

      const error = new Error("Turn on GPS, then press the refresh button.");
      error.code = 2;
      throw error;
    }

    // GPS yang baru dinyalakan butuh beberapa detik untuk dapat posisi.
    // Coba ulang sampai sekitar 12 detik sebelum menyerah.
    for (let attempt = 0; !result.checked && attempt < 8; attempt++) {
      await sleep(1500);
      result = await MockLocation.checkMockLocation();
    }

    if (!result.checked) {
      const error = new Error(
        "Lokasi belum berhasil diperoleh. Tekan tombol refresh untuk mencoba lagi.",
      );
      error.code = 3;
      throw error;
    }

    if (result.isMock) {
      throw new Error("Fake GPS terdeteksi. Matikan aplikasi lokasi palsu.");
    }

    return {
      latitude: result.latitude,
      longitude: result.longitude,
      accuracy: result.accuracy,
      isMock: result.isMock,
    };
  }

  // iOS / Web
  if (!navigator.geolocation) {
    throw new Error("GPS tidak didukung perangkat ini.");
  }

  const position = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  });

  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    isMock: false,
  };
};

// Haversine Formula
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371000;

  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

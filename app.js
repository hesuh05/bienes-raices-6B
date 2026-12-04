const map = L.map('map').setView([20, 0], 2);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const coordinatesElement = document.getElementById('coordenadas');
const destinationElement = document.getElementById('destino');
const statusElement = document.getElementById('estado');
const startButton = document.getElementById('btn-seguimiento');
const stopButton = document.getElementById('btn-detener');
const arrivalRadiusMeters = 10;

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
        console.error('No se pudo registrar el service worker:', error);
        statusElement.textContent = 'No se pudo activar el modo sin conexion.';
    });
}

let currentMarker;
let destinationMarker;
let destination;
let watchId = null;

function updateCurrentLocation(position, follow = false) {
    const { latitude, longitude } = position.coords;
    const location = [latitude, longitude];
    coordinatesElement.textContent = `${latitude}, ${longitude}`;

    if (!currentMarker) {
        currentMarker = L.marker(location).addTo(map).bindPopup('Ubicacion actual');
    } else {
        currentMarker.setLatLng(location);
    }

    if (follow) {
        map.panTo(location);
    } else {
        map.setView(location, 16);
    }
}

function stopTracking() {
    if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
    }
    startButton.disabled = false;
    stopButton.disabled = true;
}

function getLocationError(error) {
    switch (error.code) {
        case error.PERMISSION_DENIED:
            return 'Permiso de ubicacion denegado.';
        case error.POSITION_UNAVAILABLE:
            return 'No se pudo determinar la ubicacion.';
        case error.TIMEOUT:
            return 'Se agoto el tiempo para obtener la ubicacion.';
        default:
            return `Error de ubicacion: ${error.message}`;
    }
}

map.on('click', (event) => {
    destination = event.latlng;
    destinationElement.textContent = `${destination.lat.toFixed(6)}, ${destination.lng.toFixed(6)}`;

    if (!destinationMarker) {
        destinationMarker = L.marker(destination).addTo(map).bindPopup('Destino');
    } else {
        destinationMarker.setLatLng(destination);
    }
    destinationMarker.openPopup();
    statusElement.textContent = 'Destino seleccionado. Inicia el seguimiento para comenzar.';
});

document.getElementById('btn-ubicar').addEventListener('click', () => {
    if (!navigator.geolocation) {
        statusElement.textContent = 'Este navegador no permite acceder a la ubicacion.';
        return;
    }

    navigator.geolocation.getCurrentPosition((position) => {
        updateCurrentLocation(position);
        navigator.vibrate([200, 100, 200])
    }, (error) => {
        const message = getLocationError(error);
        statusElement.textContent = message;
        alert(message);
    }, { enableHighAccuracy: true });
});

startButton.addEventListener('click', () => {
    if (!destination) {
        statusElement.textContent = 'Primero, haz clic en el mapa para elegir un destino.';
        return;
    }

    if (!navigator.geolocation) {
        statusElement.textContent = 'Este navegador no permite acceder a la ubicacion.';
        return;
    }

    watchId = navigator.geolocation.watchPosition((position) => {
        updateCurrentLocation(position, true);
        const distance = map.distance(
            [position.coords.latitude, position.coords.longitude],
            destination
        );

        if (distance <= arrivalRadiusMeters) {
            stopTracking();
            const vibrated = typeof navigator.vibrate === 'function'
                && navigator.vibrate([200, 100, 200]);
            statusElement.textContent = vibrated
                ? 'Llegaste al destino. El dispositivo vibro.'
                : 'Llegaste al destino. Este dispositivo no pudo vibrar.';
            return;
        }

        statusElement.textContent = `Distancia al destino: ${Math.round(distance)} m.`;
    }, (error) => {
        stopTracking();
        statusElement.textContent = getLocationError(error);
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 });

    startButton.disabled = true;
    stopButton.disabled = false;
    statusElement.textContent = 'Seguimiento en curso...';
});

stopButton.addEventListener('click', () => {
    stopTracking();
    statusElement.textContent = 'Seguimiento detenido.';
});

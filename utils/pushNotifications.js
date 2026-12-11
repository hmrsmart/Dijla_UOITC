// This function is needed to convert the base64 VAPID key to a Uint8Array
function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

async function sendSubscriptionToServer(userId, subscription) {
    try {
        const response = await fetch('/api/notifications/subscribe', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ userId, subscription }),
        });
        if (!response.ok) {
            throw new Error('Failed to send subscription to server.');
        }
        console.log('Subscription sent to server successfully.');
    } catch (error) {
        console.error('Error sending subscription to server: ', error);
    }
}

export async function subscribeUserToPush(userId) {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        console.warn('Push messaging is not supported');
        return;
    }

    try {
        const registration = await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();

        if (subscription) {
            console.log('User is already subscribed.');
            // Optionally, re-send to server to ensure it's up to date
            await sendSubscriptionToServer(userId, subscription);
            return;
        }

        const response = await fetch('/api/notifications/vapid-public-key');
        if (!response.ok) {
            throw new Error('Could not fetch VAPID public key from server.');
        }
        const vapidPublicKey = await response.text();
        const convertedVapidKey = urlBase64ToUint8Array(vapidPublicKey);

        subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: convertedVapidKey,
        });

        console.log('User is subscribed.');
        await sendSubscriptionToServer(userId, subscription);

    } catch (error) {
        console.error('Failed to subscribe the user: ', error);
    }
}

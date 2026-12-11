export const createFolderInDrive = async (accessToken, folderName) => {
    const metadata = {
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
    };

    const response = await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(metadata),
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error.message || 'Failed to create folder in Google Drive.');
    }

    const data = await response.json();
    return data.id;
};

export const uploadFileToDrive = async (accessToken, fileBlob, fileName, fileMimeType, folderId = null) => {
    const metadata = {
        name: fileName,
        mimeType: fileMimeType,
        ...(folderId && { parents: [folderId] }),
    };

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', fileBlob);

    const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${accessToken}`,
        },
        body: form,
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error.message || `Failed to upload ${fileName} to Google Drive.`);
    }

    return await response.json();
};
// Attachment upload and authenticated download endpoints.
import { downloadFile, ENDPOINTS, http } from '#lib/api/index.js';

export const fileService = {
	async upload(file: File): Promise<string> {
		const form = new FormData();
		form.append('file', file);
		const res = await http.post<{ id: string }>(ENDPOINTS.files.uploads, form);
		return res.id;
	},
	downloadAttachment: (attachmentId: string, fallbackFilename = 'lampiran') =>
		downloadFile(ENDPOINTS.files.uploadById(attachmentId), fallbackFilename)
};

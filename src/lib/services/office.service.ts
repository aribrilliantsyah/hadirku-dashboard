// Office settings, absence types, and company holidays endpoints.
import { ENDPOINTS, http } from '#lib/api/index.js';
import type {
	AbsenceType,
	CreateAbsenceTypePayload,
	Holiday,
	Office,
	UpdateAbsenceTypePayload,
	UpsertHolidayPayload
} from '#lib/types/index.js';

export const officeService = {
	holidaysEndpoint: ENDPOINTS.office.holidays,
	getOffice: () => http.get<Office>(ENDPOINTS.office.root),
	updateOffice: (payload: Office) => http.put<Office>(ENDPOINTS.office.root, payload),
	getAbsenceTypes: () => http.get<AbsenceType[]>(ENDPOINTS.office.absenceTypes),
	createAbsenceType: (payload: CreateAbsenceTypePayload) =>
		http.post<AbsenceType>(ENDPOINTS.office.absenceTypes, payload),
	updateAbsenceType: (id: number, payload: UpdateAbsenceTypePayload) =>
		http.put<AbsenceType>(ENDPOINTS.office.absenceTypeById(id), payload),
	upsertHoliday: (workDate: string, payload: UpsertHolidayPayload) =>
		http.put<Holiday>(ENDPOINTS.office.holidayByDate(workDate), payload),
	deleteHoliday: (workDate: string) => http.delete<void>(ENDPOINTS.office.holidayByDate(workDate))
};

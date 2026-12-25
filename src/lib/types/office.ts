// Office configuration, absence types, and holiday contracts.

export interface Office {
	name: string;
	latitude: number;
	longitude: number;
	radius_m: number;
	annual_leave: number;
	cutoff_day: number;
	starts: string;
	ends: string;
}

export interface AbsenceType {
	id: number;
	seed_key: string | null;
	name: string;
	cut_annual_leave: boolean;
	active: boolean;
}

export interface CreateAbsenceTypePayload {
	name: string;
	cut_annual_leave: boolean;
}

export interface UpdateAbsenceTypePayload {
	name: string;
	cut_annual_leave: boolean;
	active: boolean;
}

export interface Holiday {
	work_date: string;
	name: string;
}

export interface UpsertHolidayPayload {
	name: string;
}

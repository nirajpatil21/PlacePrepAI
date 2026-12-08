import rawCompanies from "@/data/companies.json";

export interface Company {
  name: string;
  company_type: string;
  role_types: string[];
  interview_rounds: string[];
  key_topics: string[];
}

export const companies = rawCompanies as Company[];

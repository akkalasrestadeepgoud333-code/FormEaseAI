export type Category =
  | 'Government'
  | 'Identity'
  | 'Driving'
  | 'Education'
  | 'Banking'
  | 'Employment'
  | 'Business'
  | 'Other'

export type ApplicationInfo = {
  id: string
  name: string
  category: Category
  description: string
  officialUrl?: string
  fee: string
  processingTime: string
  eligibility: string[]
  documents: string[]
  steps: string[]
  sourceNote: string
  verifiedOn: string
}

export const categories: Category[] = [
  'Government',
  'Identity',
  'Driving',
  'Education',
  'Banking',
  'Employment',
  'Business',
  'Other',
]

export const applications: ApplicationInfo[] = [
  {
    id: 'learning-driving-licence',
    name: 'Learning Driving Licence',
    category: 'Driving',
    description: 'Apply for a learner’s licence before you start learning to drive.',
    officialUrl: 'https://parivahan.gov.in/',
    fee: 'Check the official portal for current fees',
    processingTime: 'Varies by state and authority',
    eligibility: [
      'Applicant must meet the minimum age required by the state authority.',
      'Identity, address and age proof are usually required.',
      'Rules can differ by state and vehicle category.',
    ],
    documents: [
      'Identity proof',
      'Address proof',
      'Age proof',
      'Passport-size photograph',
      'Application fee receipt',
    ],
    steps: [
      'Visit the official transport portal for your state.',
      'Select the learner licence service and fill the application.',
      'Upload the required documents and pay the fee.',
      'Book and attend the appointment if required.',
      'Download the acknowledgement and track status officially.',
    ],
    sourceNote: 'Indicative guidance only. Confirm current rules on the official portal.',
    verifiedOn: 'Check the linked official source for current rules',
  },
  {
    id: 'passport',
    name: 'Passport',
    category: 'Government',
    description: 'Apply for or reissue an Indian passport through the official portal.',
    officialUrl: 'https://www.passportindia.gov.in/',
    fee: 'Check the official portal for current fees',
    processingTime: 'Varies by application type and police verification',
    eligibility: [
      'Indian citizenship is required.',
      'Documents depend on whether this is a fresh application or reissue.',
      'Minors and first-time applicants may need additional documents.',
    ],
    documents: [
      'Identity proof',
      'Address proof',
      'Date of birth proof',
      'Passport-size photographs',
      'Application receipt',
    ],
    steps: [
      'Register on the official passport portal.',
      'Choose fresh passport or reissue and complete the form.',
      'Upload documents and pay the fee.',
      'Book an appointment at the Passport Seva Kendra.',
      'Complete police verification if required.',
    ],
    sourceNote: 'Indicative guidance only. Confirm current rules on the official portal.',
    verifiedOn: 'Check the linked official source for current rules',
  },
  {
    id: 'aadhaar-card',
    name: 'Aadhaar Card',
    category: 'Identity',
    description: 'Enrol for or update your Aadhaar identity details.',
    officialUrl: 'https://uidai.gov.in/',
    fee: 'Check the official portal for current charges',
    processingTime: 'Varies after enrolment or update request',
    eligibility: [
      'Residents of India can enrol.',
      'Children may require parent or guardian details.',
      'Update rules depend on the type of change requested.',
    ],
    documents: [
      'Proof of identity',
      'Proof of address',
      'Date of birth proof',
      'Mobile number for updates',
    ],
    steps: [
      'Visit the official UIDAI website.',
      'Choose enrolment or update.',
      'Book an appointment at an Aadhaar centre if needed.',
      'Submit biometrics and supporting documents.',
      'Track the request using the official reference number.',
    ],
    sourceNote: 'Indicative guidance only. Confirm current rules on the official portal.',
    verifiedOn: 'Check the linked official source for current rules',
  },
  {
    id: 'scholarship',
    name: 'Education Scholarship',
    category: 'Education',
    description: 'Find and apply for scholarships based on your course and eligibility.',
    fee: 'Usually no fee, but check the scheme rules',
    processingTime: 'Depends on the scholarship provider',
    eligibility: [
      'Eligibility depends on scheme, course, income and category.',
      'Some schemes are state-specific or institution-specific.',
      'Check the official scheme notification before applying.',
    ],
    documents: [
      'Academic marksheets',
      'Bonafide certificate',
      'Income proof',
      'Category or reservation proof if applicable',
      'Bank details',
    ],
    steps: [
      'Identify the correct scholarship scheme.',
      'Read the official eligibility notification.',
      'Prepare the required documents.',
      'Submit the application before the deadline.',
      'Track selection and disbursement through official channels.',
    ],
    sourceNote: 'Scholarship rules vary widely. This is a generic starting point.',
    verifiedOn: 'Check the linked official source for current rules',
  },
  {
    id: 'bank-account',
    name: 'Bank Account',
    category: 'Banking',
    description: 'Open a savings account with a bank using the required KYC documents.',
    fee: 'Depends on the bank and account type',
    processingTime: 'Usually processed by the bank after KYC',
    eligibility: [
      'Identity and address KYC documents are required.',
      'Minimum age and account rules differ by bank.',
      'Some banks offer simplified accounts for specific applicants.',
    ],
    documents: [
      'Identity proof',
      'Address proof',
      'PAN or Form 60 where applicable',
      'Passport-size photographs',
      'Initial deposit if required by the bank',
    ],
    steps: [
      'Choose a bank and account type.',
      'Check the bank’s current account-opening rules.',
      'Fill the application online or at a branch.',
      'Complete KYC and video verification if required.',
      'Collect the account details from the bank.',
    ],
    sourceNote: 'Bank policies differ. Confirm details with your chosen bank.',
    verifiedOn: 'Check the linked official source for current rules',
  },
  {
    id: 'gst-registration',
    name: 'GST Registration',
    category: 'Business',
    description: 'Register a business for GST through the official tax portal.',
    officialUrl: 'https://www.gst.gov.in/',
    fee: 'Check the official portal for current fees',
    processingTime: 'Depends on authority verification',
    eligibility: [
      'Registration depends on business turnover and activity.',
      'Some businesses must register regardless of turnover.',
      'State and constitution of business affect the process.',
    ],
    documents: [
      'PAN of the business or proprietor',
      'Address proof',
      'Bank account details',
      'Proof of business constitution',
      'Authorised signatory details',
    ],
    steps: [
      'Check whether your business needs GST registration.',
      'Collect business and promoter documents.',
      'Apply on the official GST portal.',
      'Respond to any authority query.',
      'Download the registration certificate once approved.',
    ],
    sourceNote: 'Tax rules change frequently. Confirm with the official portal or a professional.',
    verifiedOn: 'Check the linked official source for current rules',
  },
]

export const getApplication = (id: string | undefined) =>
  applications.find((application) => application.id === id)

import mongoose from 'mongoose';

const itdaSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'ITDA name is required'],
      trim: true,
      unique: true,
    },
    nameTe: {
      type: String,
      trim: true,
      default: '',
    },
    state: { type: String, trim: true, default: 'Andhra Pradesh', maxlength: 80 },
    officeAddress: { type: String, trim: true, default: '', maxlength: 500 },
    pinCode: {
      type: String,
      trim: true,
      default: '',
      match: [/^$|^\d{6}$/, 'PIN code must contain 6 digits'],
    },
    officialPhone: { type: String, trim: true, default: '', maxlength: 30 },
    officialEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      maxlength: 254,
      match: [/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address'],
    },
    projectOfficerName: { type: String, trim: true, default: '', maxlength: 160 },
    projectOfficerDesignation: { type: String, trim: true, default: '', maxlength: 120 },
    establishmentYear: { type: Number, min: 1800, max: new Date().getFullYear() },
    numberOfDistricts: { type: Number, min: 0 },
    numberOfMandals: { type: Number, min: 0 },
    numberOfGramPanchayats: { type: Number, min: 0 },
    numberOfVillages: { type: Number, min: 0 },
    tribalPopulation: { type: Number, min: 0 },
    totalPopulation: { type: Number, min: 0 },
    area: { type: Number, min: 0 },
    scheduledAreaStatus: { type: String, enum: ['yes', 'no', 'unknown'], default: 'unknown' },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    sourceName: { type: String, trim: true, default: '', maxlength: 200 },
    sourceUrl: { type: String, trim: true, default: '', maxlength: 2048 },
    sourceDocument: { type: String, trim: true, default: '', maxlength: 500 },
    sourceDate: { type: Date },
    lastVerifiedAt: { type: Date },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verificationNotes: { type: String, trim: true, default: '', maxlength: 2000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    code: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },
    district: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'District',
      required: [true, 'Primary district reference is required'],
    },
    headquarters: {
      type: String,
      trim: true,
      default: '',
    },
    isMappingEditable: {
      type: Boolean,
      default: true,
    },
    mappingNote: {
      type: String,
      trim: true,
      default:
        'Editable: mandal and village mapping must be verified with the Tribal Welfare Department.',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

itdaSchema.index({ district: 1, name: 1 });
itdaSchema.index({ isActive: 1, name: 1 });
itdaSchema.index({ verificationStatus: 1, isActive: 1 });
itdaSchema.index({ name: 'text', nameTe: 'text', code: 'text', headquarters: 'text' });

itdaSchema.pre('validate', function validateVerifiedSource(next) {
  if (
    this.verificationStatus === 'verified' &&
    (!this.sourceName || !this.sourceUrl || !this.lastVerifiedAt)
  ) {
    this.invalidate(
      'verificationStatus',
      'Verified ITDAs require source name, source URL, and last verified date'
    );
  }
  next();
});

export const Itda = mongoose.model('Itda', itdaSchema);

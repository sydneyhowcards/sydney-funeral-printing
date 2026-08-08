import { ISettings } from './settings.interface';
import { Settings } from './settings.model';

const getSettings = async (): Promise<ISettings | null> => {
  let settings = await Settings.findOne();
  if (!settings) {
    // Create default settings if not exists
    settings = await Settings.create({ activeStorageProvider: 'local' });
  }
  return settings;
};

const updateSettings = async (payload: Partial<ISettings>): Promise<ISettings | null> => {
  let settings = await Settings.findOne();
  if (!settings) {
    settings = await Settings.create({ activeStorageProvider: 'local' });
  }

  const updatedSettings = await Settings.findOneAndUpdate(
    { _id: settings._id },
    { $set: payload },
    { new: true }
  );

  return updatedSettings;
};

export const SettingsService = {
  getSettings,
  updateSettings,
};

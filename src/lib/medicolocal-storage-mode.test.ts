import {describe,it,expect,vi} from 'vitest';
vi.mock('./shared-backend',()=>({sharedBackendClient:{}}));
import {getStorageMode,getStorageModeSync,refreshStorageMode} from './storage-mode';
describe('Local-only pharmacy data',()=>{
  it('does not reuse a cached online mode from the previous software',async()=>{
    localStorage.setItem('SALEzy:storage-mode:old-store','cloud');
    expect(getStorageModeSync('old-store')).toBe('local');
    expect(await getStorageMode('old-store')).toBe('local');
    expect(await refreshStorageMode('old-store')).toBe('local');
    expect(localStorage.getItem('SALEzy:storage-mode:old-store')).toBe('cloud');
  });
  it('never falls back to online pharmacy data while a mode is unknown',()=>{
    expect(getStorageModeSync('new-store')).toBe('local');
    expect(getStorageModeSync('')).toBe('local');
  });
});
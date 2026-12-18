'use client';

import { AssetForm } from '@/components/asset-form';
import { WorkspaceShell } from '@/components/workspace-shell';

export default function NewAssetPage() {
  return <WorkspaceShell allowedRoles={['ADMIN', 'DEPARTMENT_HEAD']}><AssetForm /></WorkspaceShell>;
}

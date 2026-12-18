'use client';

import { useParams } from 'next/navigation';
import { AssetForm } from '@/components/asset-form';
import { WorkspaceShell } from '@/components/workspace-shell';

export default function EditAssetPage() {
  const { id } = useParams<{ id: string }>();
  return <WorkspaceShell allowedRoles={['ADMIN', 'DEPARTMENT_HEAD']}><AssetForm assetId={id} /></WorkspaceShell>;
}

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReminderTemplatesDialog } from './ReminderTemplatesDialog';
import { SendReminderDialog } from './SendReminderDialog';
import { DEFAULT_TEMPLATES, renderReminder } from '@/lib/reminder-templates';

afterEach(cleanup);
describe('read-only reminder messages', () => {
  it('does not mutate a saved message when typing into the viewer', () => {
    render(<ReminderTemplatesDialog open onOpenChange={vi.fn()} templates={DEFAULT_TEMPLATES} />);
    const message = screen.getByLabelText('Message') as HTMLTextAreaElement;
    expect(message.readOnly).toBe(true);
    fireEvent.change(message, { target: { value: 'Changed message' } });
    fireEvent.click(screen.getByRole('button', { name: 'We miss you' }));
    fireEvent.click(screen.getByRole('button', { name: 'Loyalty stamps reminder' }));
    expect(message.value).toBe(DEFAULT_TEMPLATES[0].body);
  });
  it('sends the rendered template rather than an edited preview', () => {
    const onSend = vi.fn();
    const context = { customer_name: 'Sam', store_name: 'MEDIco', stamps: 2, stamps_required: 5 };
    render(<SendReminderDialog open onOpenChange={vi.fn()} customerName="Sam" templates={DEFAULT_TEMPLATES} context={context} onManage={vi.fn()} onSend={onSend} />);
    const preview = screen.getByLabelText('Preview') as HTMLTextAreaElement;
    expect(preview.readOnly).toBe(true);
    fireEvent.change(preview, { target: { value: 'Unapproved text' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send on WhatsApp' }));
    expect(onSend).toHaveBeenCalledWith(renderReminder(DEFAULT_TEMPLATES[0].body, [], context), DEFAULT_TEMPLATES[0]);
  });
});
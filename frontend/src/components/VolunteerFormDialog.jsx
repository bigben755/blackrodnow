import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const EMPTY = { title: "", description: "", age: "", time: "", skills: "", location: "", closing_date: "", contact_email: "" };

const FIELDS = [
    { key: "age", label: "Who can help (age)", placeholder: "e.g. 16+, Adults, DofE welcome" },
    { key: "time", label: "Time commitment", placeholder: "e.g. 2 hours on Saturday mornings" },
    { key: "skills", label: "Skills or experience", placeholder: "e.g. Friendly, no experience needed" },
    { key: "location", label: "Location", placeholder: "e.g. Blackrod Community Centre" },
];

const inputCls = "w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary";

export const VolunteerFormDialog = ({ open, initial, busy, onClose, onSave }) => {
    const [form, setForm] = useState(EMPTY);
    useEffect(() => {
        if (open) setForm({ ...EMPTY, ...(initial || {}) });
    }, [open, initial]);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
    const submit = (e) => {
        e.preventDefault();
        onSave(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, form[k] || ""])));
    };

    return (
        <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
            <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto" data-testid="volunteer-form-dialog">
                <DialogHeader>
                    <DialogTitle className="font-display">{initial?.id ? "Edit volunteering opportunity" : "Add a volunteering opportunity"}</DialogTitle>
                    <DialogDescription>It will appear on your organisation page and the Blackrod Now volunteering page.</DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <label className="block text-sm font-semibold">Title *
                        <input required maxLength={140} value={form.title} onChange={set("title")} placeholder="e.g. Café helper" className={`${inputCls} mt-1.5`} data-testid="volunteer-form-title" />
                    </label>
                    <label className="block text-sm font-semibold">What will volunteers do? *
                        <textarea required rows={4} maxLength={2000} value={form.description} onChange={set("description")} className={`${inputCls} mt-1.5 resize-y`} data-testid="volunteer-form-description" />
                    </label>
                    <div className="grid sm:grid-cols-2 gap-4">
                        {FIELDS.map((f) => (
                            <label key={f.key} className="block text-sm font-semibold">{f.label}
                                <input maxLength={200} value={form[f.key]} onChange={set(f.key)} placeholder={f.placeholder} className={`${inputCls} mt-1.5 font-normal`} data-testid={`volunteer-form-${f.key}`} />
                            </label>
                        ))}
                        <label className="block text-sm font-semibold">Closing date
                            <input type="date" value={form.closing_date} onChange={set("closing_date")} className={`${inputCls} mt-1.5 font-normal`} data-testid="volunteer-form-closing-date" />
                            <span className="block text-xs font-normal text-muted-foreground mt-1">Leave blank to keep it open.</span>
                        </label>
                        <label className="block text-sm font-semibold">Contact email for enquiries
                            <input type="email" value={form.contact_email} onChange={set("contact_email")} placeholder="Uses your main email if blank" className={`${inputCls} mt-1.5 font-normal`} data-testid="volunteer-form-contact-email" />
                        </label>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={onClose} className="px-4 py-2 rounded-full border border-border text-sm font-semibold hover:bg-muted" data-testid="volunteer-form-cancel">Cancel</button>
                        <button type="submit" disabled={busy} className="px-5 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-60" data-testid="volunteer-form-save">
                            {busy ? "Saving…" : initial?.id ? "Save changes" : "Publish opportunity"}
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
};

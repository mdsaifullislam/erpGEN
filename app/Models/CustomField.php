<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class CustomField extends Model
{
    public const ELEMENTS = ['text' => 'Text', 'textarea' => 'Textarea', 'select' => 'Select (options in Format, comma separated)', 'checkbox' => 'Checkbox', 'date' => 'Date'];

    protected $fillable = ['name', 'db_column', 'element', 'format', 'help_text', 'encrypted', 'fieldset_id'];

    protected function casts(): array
    {
        return ['encrypted' => 'boolean'];
    }

    protected static function booted(): void
    {
        static::creating(function (CustomField $field) {
            if (empty($field->db_column)) {
                $field->db_column = '_snipeit_'.Str::slug($field->name, '_');
            }
        });
    }

    public function fieldset(): BelongsTo
    {
        return $this->belongsTo(Fieldset::class);
    }

    public function values(): HasMany
    {
        return $this->hasMany(CustomFieldValue::class);
    }

    /** Options for select elements, parsed from the format column. */
    public function options(): array
    {
        if ($this->element !== 'select' || ! $this->format) {
            return [];
        }

        return collect(explode(',', $this->format))->map(fn ($o) => trim($o))->filter()->values()->all();
    }
}

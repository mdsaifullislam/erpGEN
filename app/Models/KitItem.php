<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KitItem extends Model
{
    public const TYPES = ['model' => 'Asset Model', 'license' => 'License', 'accessory' => 'Accessory', 'consumable' => 'Consumable', 'component' => 'Component'];

    protected $fillable = ['kit_id', 'item_type', 'item_id', 'qty'];

    public function kit(): BelongsTo
    {
        return $this->belongsTo(Kit::class);
    }

    public function item()
    {
        return match ($this->item_type) {
            'model' => AssetModel::find($this->item_id),
            'license' => License::find($this->item_id),
            'accessory' => Accessory::find($this->item_id),
            'consumable' => Consumable::find($this->item_id),
            'component' => Component::find($this->item_id),
            default => null,
        };
    }

    public function itemName(): string
    {
        return $this->item()?->name ?? ('#'.$this->item_id);
    }
}

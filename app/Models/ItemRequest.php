<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ItemRequest extends Model
{
    protected $table = 'item_requests';

    protected $fillable = ['user_id', 'item_type', 'item_id', 'qty', 'note', 'status', 'fulfilled_by'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function fulfiller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'fulfilled_by');
    }

    public function item()
    {
        return match ($this->item_type) {
            'model' => AssetModel::find($this->item_id),
            'asset' => Asset::find($this->item_id),
            'accessory' => Accessory::find($this->item_id),
            default => null,
        };
    }

    public function itemName(): string
    {
        $item = $this->item();
        if (! $item) {
            return '#'.$this->item_id;
        }

        return $item->name ?: ($item->asset_tag ?? '#'.$this->item_id);
    }
}

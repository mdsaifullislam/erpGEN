<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ActionLog extends Model
{
    protected $fillable = [
        'user_id', 'action_type', 'item_type', 'item_id', 'item_name',
        'target_type', 'target_id', 'target_name', 'note',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Record an activity entry. Item/target may be a model or a plain name.
     */
    public static function record(string $action, string $itemType, $item = null, $target = null, ?string $targetType = null, ?string $note = null): self
    {
        $itemId = $item instanceof Model ? $item->getKey() : (is_numeric($item) ? $item : null);
        $itemName = $item instanceof Model ? ($item->name ?? $item->title ?? $item->asset_tag ?? null) : (is_string($item) ? $item : null);

        $targetId = $target instanceof Model ? $target->getKey() : (is_numeric($target) ? $target : null);
        $targetName = $target instanceof Model ? ($target->name ?? $target->title ?? null) : (is_string($target) ? $target : null);

        if ($target instanceof Model && $targetType === null) {
            $targetType = class_basename($target) === 'User' ? 'user' : strtolower(class_basename($target));
        }

        return static::create([
            'user_id' => auth()->id(),
            'action_type' => $action,
            'item_type' => $itemType,
            'item_id' => $itemId,
            'item_name' => $itemName,
            'target_type' => $targetType,
            'target_id' => $targetId,
            'target_name' => $targetName,
            'note' => $note,
        ]);
    }

    public function describe(): string
    {
        $who = $this->user?->name ?? 'System';
        $item = $this->item_name ?? ('#'.$this->item_id);
        $target = $this->target_name ? ' to '.$this->target_name : '';

        return "{$who} {$this->action_type} {$this->item_type} {$item}{$target}";
    }
}

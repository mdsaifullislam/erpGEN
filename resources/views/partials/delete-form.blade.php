<form method="POST" action="{{ $action }}" class="inline" onsubmit="return confirm('Are you sure you want to delete this? This cannot be undone.')">
    @csrf
    @method('DELETE')
    <button class="text-red-600 hover:underline text-sm">Delete</button>
</form>
